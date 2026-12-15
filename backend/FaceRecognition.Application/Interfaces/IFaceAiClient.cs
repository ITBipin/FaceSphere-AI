using FaceRecognition.Application.DTOs;

namespace FaceRecognition.Application.Interfaces;

public sealed record AiRegisterResult(
    bool Success,
    bool FaceDetected,
    int FaceCount,
    ImageQualityDto? ImageQuality,
    float[]? FaceEmbedding,
    string ModelName,
    BoundingBoxDto? BoundingBox,
    int ImageWidth,
    int ImageHeight,
    int ProcessingTimeMs,
    string Message);

public sealed record AiRecognizeResult(
    bool FaceDetected,
    int FaceCount,
    string MatchStatus,
    bool IsMatch,
    double? SimilarityScore,
    double ThresholdUsed,
    BoundingBoxDto? BoundingBox,
    IReadOnlyList<BoundingBoxDto> BoundingBoxes,
    ImageQualityDto? ImageQuality,
    int ImageWidth,
    int ImageHeight,
    int ProcessingTimeMs,
    string ModelName,
    string RecognitionMessage,
    string LivenessNotice);

public sealed record AiHealthResult(
    bool IsHealthy,
    bool ModelLoaded,
    string? ModelName);

public interface IFaceAiClient
{
    Task<AiHealthResult> GetHealthAsync(CancellationToken cancellationToken = default);

    Task<AiRegisterResult> RegisterFaceAsync(
        byte[] imageBytes,
        string fileName,
        string contentType,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default);

    Task<AiRecognizeResult> RecognizeFaceAsync(
        byte[] frameBytes,
        string fileName,
        string contentType,
        float[] registeredEmbedding,
        double? threshold,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default);
}
