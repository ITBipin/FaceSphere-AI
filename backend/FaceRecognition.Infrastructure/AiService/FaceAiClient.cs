using System.Globalization;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Serialization;
using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using FaceRecognition.Domain.Exceptions;
using Microsoft.Extensions.Logging;

namespace FaceRecognition.Infrastructure.AiService;

public sealed class FaceAiOptions
{
    public const string SectionName = "FaceAiService";
    public string BaseUrl { get; set; } = "http://localhost:8000";
    public int TimeoutSeconds { get; set; } = 30;
}

public sealed class FaceAiClient(
    HttpClient httpClient,
    ILogger<FaceAiClient> logger) : IFaceAiClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public async Task<AiHealthResult> GetHealthAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            using var response = await httpClient.GetAsync("/health", cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                return new AiHealthResult(false, false, null);
            }

            var json = await response.Content.ReadAsStringAsync(cancellationToken);
            var dto = JsonSerializer.Deserialize<PythonHealthResponse>(json, JsonOptions);
            return dto is null
                ? new AiHealthResult(false, false, null)
                : new AiHealthResult(
                    dto.Status == "healthy",
                    dto.ModelLoaded,
                    dto.ModelName);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to reach Python Face AI Service health endpoint.");
            return new AiHealthResult(false, false, null);
        }
    }

    public async Task<AiRegisterResult> RegisterFaceAsync(
        byte[] imageBytes,
        string fileName,
        string contentType,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default)
    {
        using var form = new MultipartFormDataContent();
        using var imageContent = new ByteArrayContent(imageBytes);
        imageContent.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        form.Add(imageContent, "image", fileName);

        if (minFaceSize.HasValue)
        {
            form.Add(new StringContent(minFaceSize.Value.ToString(CultureInfo.InvariantCulture)), "min_face_size");
        }
        if (qualityThreshold.HasValue)
        {
            form.Add(new StringContent(qualityThreshold.Value.ToString(CultureInfo.InvariantCulture)), "quality_threshold");
        }

        HttpResponseMessage response;
        try
        {
            response = await httpClient.PostAsync("/api/face/register", form, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error calling Python Face AI Service /api/face/register.");
            throw new ExternalServiceException("Face AI service is currently unavailable. Please verify it is running.");
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("AI service register returned {StatusCode}: {Body}", (int)response.StatusCode, body);
                throw new ExternalServiceException($"Face AI service rejected the request ({(int)response.StatusCode}).");
            }

            var parsed = JsonSerializer.Deserialize<PythonRegisterResponse>(body, JsonOptions)
                ?? throw new ExternalServiceException("Invalid response from Face AI service.");

            return new AiRegisterResult(
                parsed.Success,
                parsed.FaceDetected,
                parsed.FaceCount,
                MapQuality(parsed.ImageQuality),
                parsed.FaceEmbedding,
                parsed.ModelName,
                MapBox(parsed.BoundingBox),
                parsed.ImageWidth,
                parsed.ImageHeight,
                parsed.ProcessingTimeMs,
                parsed.Message);
        }
    }

    public async Task<AiRecognizeResult> RecognizeFaceAsync(
        byte[] frameBytes,
        string fileName,
        string contentType,
        float[] registeredEmbedding,
        double? threshold,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default)
    {
        using var form = new MultipartFormDataContent();
        using var imageContent = new ByteArrayContent(frameBytes);
        imageContent.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
        form.Add(imageContent, "image", fileName);

        var embeddingJson = JsonSerializer.Serialize(registeredEmbedding);
        form.Add(new StringContent(embeddingJson), "registered_embedding");

        if (threshold.HasValue)
        {
            form.Add(new StringContent(threshold.Value.ToString(CultureInfo.InvariantCulture)), "threshold");
        }
        if (minFaceSize.HasValue)
        {
            form.Add(new StringContent(minFaceSize.Value.ToString(CultureInfo.InvariantCulture)), "min_face_size");
        }
        if (qualityThreshold.HasValue)
        {
            form.Add(new StringContent(qualityThreshold.Value.ToString(CultureInfo.InvariantCulture)), "quality_threshold");
        }

        HttpResponseMessage response;
        try
        {
            response = await httpClient.PostAsync("/api/face/recognize", form, cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Error calling Python Face AI Service /api/face/recognize.");
            throw new ExternalServiceException("Face AI service is currently unavailable.");
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("AI service recognize returned {StatusCode}: {Body}", (int)response.StatusCode, body);
                throw new ExternalServiceException($"Face AI service returned {(int)response.StatusCode}.");
            }

            var parsed = JsonSerializer.Deserialize<PythonRecognizeResponse>(body, JsonOptions)
                ?? throw new ExternalServiceException("Invalid recognition response from Face AI service.");

            return new AiRecognizeResult(
                parsed.FaceDetected,
                parsed.FaceCount,
                parsed.MatchStatus,
                parsed.IsMatch,
                parsed.SimilarityScore,
                parsed.ThresholdUsed,
                MapBox(parsed.BoundingBox),
                parsed.BoundingBoxes.Select(MapBox).Where(b => b is not null).Cast<BoundingBoxDto>().ToList(),
                MapQuality(parsed.ImageQuality),
                parsed.ImageWidth,
                parsed.ImageHeight,
                parsed.ProcessingTimeMs,
                parsed.ModelName,
                parsed.RecognitionMessage,
                parsed.LivenessNotice);
        }
    }

    private static ImageQualityDto? MapQuality(PythonImageQuality? q) =>
        q is null
            ? null
            : new ImageQualityDto(
                q.IsAcceptable,
                q.QualityScore,
                q.BlurScore,
                q.BrightnessScore,
                q.FaceWidth,
                q.FaceHeight,
                q.DetectionConfidence,
                q.Reasons);

    private static BoundingBoxDto? MapBox(PythonBoundingBox? b) =>
        b is null
            ? null
            : new BoundingBoxDto(b.X, b.Y, b.Width, b.Height, b.Confidence, b.IsMatch, b.Label);

    private sealed class PythonHealthResponse
    {
        [JsonPropertyName("status")] public string Status { get; set; } = string.Empty;
        [JsonPropertyName("model_loaded")] public bool ModelLoaded { get; set; }
        [JsonPropertyName("model_name")] public string? ModelName { get; set; }
    }

    private sealed class PythonBoundingBox
    {
        [JsonPropertyName("x")] public int X { get; set; }
        [JsonPropertyName("y")] public int Y { get; set; }
        [JsonPropertyName("width")] public int Width { get; set; }
        [JsonPropertyName("height")] public int Height { get; set; }
        [JsonPropertyName("confidence")] public double Confidence { get; set; }
        [JsonPropertyName("is_match")] public bool? IsMatch { get; set; }
        [JsonPropertyName("label")] public string? Label { get; set; }
    }

    private sealed class PythonImageQuality
    {
        [JsonPropertyName("is_acceptable")] public bool IsAcceptable { get; set; }
        [JsonPropertyName("quality_score")] public double QualityScore { get; set; }
        [JsonPropertyName("blur_score")] public double BlurScore { get; set; }
        [JsonPropertyName("brightness_score")] public double BrightnessScore { get; set; }
        [JsonPropertyName("face_width")] public int FaceWidth { get; set; }
        [JsonPropertyName("face_height")] public int FaceHeight { get; set; }
        [JsonPropertyName("detection_confidence")] public double DetectionConfidence { get; set; }
        [JsonPropertyName("reasons")] public List<string> Reasons { get; set; } = [];
    }

    private sealed class PythonRegisterResponse
    {
        [JsonPropertyName("success")] public bool Success { get; set; }
        [JsonPropertyName("face_detected")] public bool FaceDetected { get; set; }
        [JsonPropertyName("face_count")] public int FaceCount { get; set; }
        [JsonPropertyName("image_quality")] public PythonImageQuality? ImageQuality { get; set; }
        [JsonPropertyName("face_embedding")] public float[]? FaceEmbedding { get; set; }
        [JsonPropertyName("model_name")] public string ModelName { get; set; } = string.Empty;
        [JsonPropertyName("bounding_box")] public PythonBoundingBox? BoundingBox { get; set; }
        [JsonPropertyName("image_width")] public int ImageWidth { get; set; }
        [JsonPropertyName("image_height")] public int ImageHeight { get; set; }
        [JsonPropertyName("processing_time_ms")] public int ProcessingTimeMs { get; set; }
        [JsonPropertyName("message")] public string Message { get; set; } = string.Empty;
    }

    private sealed class PythonRecognizeResponse
    {
        [JsonPropertyName("face_detected")] public bool FaceDetected { get; set; }
        [JsonPropertyName("face_count")] public int FaceCount { get; set; }
        [JsonPropertyName("match_status")] public string MatchStatus { get; set; } = string.Empty;
        [JsonPropertyName("is_match")] public bool IsMatch { get; set; }
        [JsonPropertyName("similarity_score")] public double? SimilarityScore { get; set; }
        [JsonPropertyName("threshold_used")] public double ThresholdUsed { get; set; }
        [JsonPropertyName("bounding_box")] public PythonBoundingBox? BoundingBox { get; set; }
        [JsonPropertyName("bounding_boxes")] public List<PythonBoundingBox> BoundingBoxes { get; set; } = [];
        [JsonPropertyName("image_quality")] public PythonImageQuality? ImageQuality { get; set; }
        [JsonPropertyName("image_width")] public int ImageWidth { get; set; }
        [JsonPropertyName("image_height")] public int ImageHeight { get; set; }
        [JsonPropertyName("processing_time_ms")] public int ProcessingTimeMs { get; set; }
        [JsonPropertyName("model_name")] public string ModelName { get; set; } = string.Empty;
        [JsonPropertyName("recognition_message")] public string RecognitionMessage { get; set; } = string.Empty;
        [JsonPropertyName("liveness_notice")] public string LivenessNotice { get; set; } = string.Empty;
    }
}
