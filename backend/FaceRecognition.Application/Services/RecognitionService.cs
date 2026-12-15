using System.Diagnostics;
using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using FaceRecognition.Domain.Entities;
using FaceRecognition.Domain.Exceptions;
using FaceRecognition.Domain.ValueObjects;

namespace FaceRecognition.Application.Services;

public sealed class RecognitionService(
    IRegisteredPersonRepository personRepository,
    IRecognitionLogRepository logRepository,
    IFaceAiClient faceAiClient) : IRecognitionService
{
    private const string ProfileImageApiUrl = "/api/registration/profile-image";
    private const string ScoreDisclaimerText =
        "Cosine similarity percentage reflects normalized embedding alignment, not a calibrated probability.";

    public async Task<IdentifyFaceResponseDto> IdentifyAsync(
        byte[] frameBytes,
        string fileName,
        string contentType,
        double? similarityThreshold,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default)
    {
        var sw = Stopwatch.StartNew();

        var person = await personRepository.GetActivePersonAsync(cancellationToken)
            ?? throw new NotFoundException("No registered face exists. Please complete face registration first.");

        var registeredEmbedding = EmbeddingSerializer.FromBytes(person.FaceEmbedding);

        var aiResult = await faceAiClient.RecognizeFaceAsync(
            frameBytes,
            fileName,
            contentType,
            registeredEmbedding,
            similarityThreshold,
            minFaceSize,
            qualityThreshold,
            cancellationToken);

        sw.Stop();
        var totalMs = (int)sw.ElapsedMilliseconds;

        var log = new RecognitionLog
        {
            RecognitionStatus = NormalizeLogStatus(aiResult.MatchStatus),
            SimilarityScore = aiResult.SimilarityScore,
            ProcessingTimeMs = totalMs,
            CreatedAt = DateTime.UtcNow
        };
        await logRepository.AddAsync(log, cancellationToken);

        double? cosinePercent = aiResult.SimilarityScore.HasValue
            ? Math.Round(Math.Clamp(aiResult.SimilarityScore.Value, 0.0, 1.0) * 100.0, 1)
            : null;

        return new IdentifyFaceResponseDto(
            FaceDetected: aiResult.FaceDetected,
            FaceCount: aiResult.FaceCount,
            MatchStatus: aiResult.MatchStatus,
            IsMatch: aiResult.IsMatch,
            RegisteredFullName: aiResult.IsMatch ? person.FullName : null,
            ProfileImageUrl: aiResult.IsMatch ? ProfileImageApiUrl : null,
            SimilarityScore: aiResult.SimilarityScore,
            CosineScorePercent: cosinePercent,
            ScoreDisclaimer: ScoreDisclaimerText,
            ThresholdUsed: aiResult.ThresholdUsed,
            BoundingBox: aiResult.BoundingBox,
            BoundingBoxes: aiResult.BoundingBoxes,
            ImageQuality: aiResult.ImageQuality,
            ImageWidth: aiResult.ImageWidth,
            ImageHeight: aiResult.ImageHeight,
            ProcessingTimeMs: totalMs,
            AiProcessingTimeMs: aiResult.ProcessingTimeMs,
            ModelName: aiResult.ModelName,
            RecognitionMessage: aiResult.IsMatch
                ? $"Welcome, {person.FullName}"
                : aiResult.RecognitionMessage,
            LivenessNotice: aiResult.LivenessNotice);
    }

    public async Task<RecognitionHistorySummaryDto> GetHistoryAsync(int take = 50, CancellationToken cancellationToken = default)
    {
        var boundedTake = Math.Clamp(take, 1, 200);
        var stats = await logRepository.GetStatsAsync(cancellationToken);
        var logs = await logRepository.GetRecentAsync(boundedTake, cancellationToken);

        var items = logs
            .Select(l => new RecognitionLogItemDto(
                l.Id,
                l.RecognitionStatus,
                l.SimilarityScore,
                l.ProcessingTimeMs,
                l.CreatedAt))
            .ToList();

        return new RecognitionHistorySummaryDto(
            TotalAttempts: stats.Total,
            MatchedAttempts: stats.Matched,
            UnmatchedAttempts: stats.Unmatched,
            NoFaceAttempts: stats.NoFace,
            LastRecognitionAt: stats.LastAt,
            Logs: items);
    }

    private static string NormalizeLogStatus(string status)
    {
        if (string.IsNullOrWhiteSpace(status))
        {
            return "UNKNOWN";
        }
        return status.Length > 30 ? status[..30] : status;
    }
}
