namespace FaceRecognition.Application.DTOs;

public sealed record HealthStatusDto(
    string Status,
    bool DatabaseConnected,
    bool AiServiceHealthy,
    bool AiModelLoaded,
    string? AiModelName,
    DateTime TimestampUtc);
