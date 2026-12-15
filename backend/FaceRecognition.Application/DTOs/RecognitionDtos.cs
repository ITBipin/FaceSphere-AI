namespace FaceRecognition.Application.DTOs;

public sealed record IdentifyFaceResponseDto(
    bool FaceDetected,
    int FaceCount,
    string MatchStatus,
    bool IsMatch,
    string? RegisteredFullName,
    string? ProfileImageUrl,
    double? SimilarityScore,
    double? CosineScorePercent,
    string ScoreDisclaimer,
    double ThresholdUsed,
    BoundingBoxDto? BoundingBox,
    IReadOnlyList<BoundingBoxDto> BoundingBoxes,
    ImageQualityDto? ImageQuality,
    int ImageWidth,
    int ImageHeight,
    int ProcessingTimeMs,
    int AiProcessingTimeMs,
    string ModelName,
    string RecognitionMessage,
    string LivenessNotice);

public sealed record RecognitionLogItemDto(
    long Id,
    string RecognitionStatus,
    double? SimilarityScore,
    int ProcessingTimeMs,
    DateTime CreatedAt);

public sealed record RecognitionHistorySummaryDto(
    int TotalAttempts,
    int MatchedAttempts,
    int UnmatchedAttempts,
    int NoFaceAttempts,
    DateTime? LastRecognitionAt,
    IReadOnlyList<RecognitionLogItemDto> Logs);
