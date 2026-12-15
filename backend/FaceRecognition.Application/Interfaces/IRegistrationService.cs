using FaceRecognition.Application.DTOs;

namespace FaceRecognition.Application.Interfaces;

public interface IRegistrationService
{
    Task<RegistrationStatusDto> GetStatusAsync(CancellationToken cancellationToken = default);
    Task<RegisteredProfileDto> GetProfileAsync(CancellationToken cancellationToken = default);
    Task<(byte[] Bytes, string ContentType)> GetProfileImageAsync(CancellationToken cancellationToken = default);

    Task<RegisterFaceResponseDto> RegisterAsync(
        string fullName,
        string? username,
        bool biometricConsentAccepted,
        byte[] imageBytes,
        string fileName,
        string contentType,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default);

    Task<ResetRegistrationResponseDto> ResetAsync(
        bool confirm,
        bool clearLogs,
        CancellationToken cancellationToken = default);
}
