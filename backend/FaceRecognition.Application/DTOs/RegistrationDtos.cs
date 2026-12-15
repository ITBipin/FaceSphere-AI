namespace FaceRecognition.Application.DTOs;

public sealed record RegistrationStatusDto(
    bool IsRegistered,
    string? FullName,
    string? Username,
    string? ModelName,
    DateTime? RegisteredAt);

public sealed record RegisteredProfileDto(
    int Id,
    string FullName,
    string Username,
    string ModelName,
    string ProfileImageUrl,
    DateTime CreatedAt,
    DateTime UpdatedAt);

public sealed record ImageQualityDto(
    bool IsAcceptable,
    double QualityScore,
    double BlurScore,
    double BrightnessScore,
    int FaceWidth,
    int FaceHeight,
    double DetectionConfidence,
    IReadOnlyList<string> Reasons);

public sealed record BoundingBoxDto(
    int X,
    int Y,
    int Width,
    int Height,
    double Confidence,
    bool? IsMatch,
    string? Label);

public sealed record RegisterFaceResponseDto(
    bool Success,
    string Message,
    RegisteredProfileDto? Profile,
    ImageQualityDto? ImageQuality,
    BoundingBoxDto? BoundingBox,
    int ImageWidth,
    int ImageHeight,
    int ProcessingTimeMs);

public sealed record ResetRegistrationResponseDto(
    bool Success,
    string Message);
