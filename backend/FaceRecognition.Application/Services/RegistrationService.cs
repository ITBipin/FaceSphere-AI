using System.Text.RegularExpressions;
using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using FaceRecognition.Domain.Entities;
using FaceRecognition.Domain.Exceptions;
using FaceRecognition.Domain.ValueObjects;

namespace FaceRecognition.Application.Services;

public sealed partial class RegistrationService(
    IRegisteredPersonRepository personRepository,
    IRecognitionLogRepository logRepository,
    IFaceAiClient faceAiClient,
    IImageStorageService imageStorageService) : IRegistrationService
{
    private const string ProfileImageApiUrl = "/api/registration/profile-image";

    public async Task<RegistrationStatusDto> GetStatusAsync(CancellationToken cancellationToken = default)
    {
        var person = await personRepository.GetActivePersonAsync(cancellationToken);
        if (person is null)
        {
            return new RegistrationStatusDto(false, null, null, null, null);
        }

        return new RegistrationStatusDto(
            true,
            person.FullName,
            person.Username,
            person.ModelName,
            person.CreatedAt);
    }

    public async Task<RegisteredProfileDto> GetProfileAsync(CancellationToken cancellationToken = default)
    {
        var person = await personRepository.GetActivePersonAsync(cancellationToken)
            ?? throw new NotFoundException("No registered person exists yet. Please register your face first.");

        return MapProfile(person);
    }

    public async Task<(byte[] Bytes, string ContentType)> GetProfileImageAsync(CancellationToken cancellationToken = default)
    {
        var person = await personRepository.GetActivePersonAsync(cancellationToken)
            ?? throw new NotFoundException("No registered person exists.");

        var bytes = await imageStorageService.ReadProfileImageAsync(person.ProfileImagePath, cancellationToken)
            ?? throw new NotFoundException("Registered profile image file could not be found.");

        var ext = Path.GetExtension(person.ProfileImagePath).ToLowerInvariant();
        var contentType = ext switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".bmp" => "image/bmp",
            _ => "image/jpeg"
        };

        return (bytes, contentType);
    }

    public async Task<RegisterFaceResponseDto> RegisterAsync(
        string fullName,
        string? username,
        bool biometricConsentAccepted,
        byte[] imageBytes,
        string fileName,
        string contentType,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default)
    {
        if (!biometricConsentAccepted)
        {
            throw new ValidationException("Explicit biometric consent is required before registering facial data.");
        }

        var trimmedName = fullName?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedName) || trimmedName.Length < 2 || trimmedName.Length > 150)
        {
            throw new ValidationException("Full name must be between 2 and 150 characters.");
        }

        var existing = await personRepository.GetActivePersonAsync(cancellationToken);
        if (existing is not null)
        {
            throw new ConflictException(
                $"A single-person profile is already registered for '{existing.FullName}'. Reset registration before registering again.");
        }

        var aiResult = await faceAiClient.RegisterFaceAsync(
            imageBytes,
            fileName,
            contentType,
            minFaceSize,
            qualityThreshold,
            cancellationToken);

        if (!aiResult.Success || aiResult.FaceEmbedding is null || aiResult.FaceEmbedding.Length == 0)
        {
            return new RegisterFaceResponseDto(
                Success: false,
                Message: aiResult.Message,
                Profile: null,
                ImageQuality: aiResult.ImageQuality,
                BoundingBox: aiResult.BoundingBox,
                ImageWidth: aiResult.ImageWidth,
                ImageHeight: aiResult.ImageHeight,
                ProcessingTimeMs: aiResult.ProcessingTimeMs);
        }

        var normalizedUsername = BuildUsername(username, trimmedName);
        var extension = ResolveSafeExtension(contentType, fileName);
        var savedPath = await imageStorageService.SaveProfileImageAsync(imageBytes, extension, cancellationToken);

        try
        {
            var now = DateTime.UtcNow;
            var entity = new RegisteredPerson
            {
                FullName = trimmedName,
                Username = normalizedUsername,
                ProfileImagePath = savedPath,
                FaceEmbedding = EmbeddingSerializer.ToBytes(aiResult.FaceEmbedding),
                ModelName = aiResult.ModelName,
                CreatedAt = now,
                UpdatedAt = now
            };

            var savedEntity = await personRepository.AddAsync(entity, cancellationToken);
            return new RegisterFaceResponseDto(
                Success: true,
                Message: "Face registered successfully.",
                Profile: MapProfile(savedEntity),
                ImageQuality: aiResult.ImageQuality,
                BoundingBox: aiResult.BoundingBox,
                ImageWidth: aiResult.ImageWidth,
                ImageHeight: aiResult.ImageHeight,
                ProcessingTimeMs: aiResult.ProcessingTimeMs);
        }
        catch
        {
            await imageStorageService.DeleteProfileImageAsync(savedPath, cancellationToken);
            throw;
        }
    }

    public async Task<ResetRegistrationResponseDto> ResetAsync(
        bool confirm,
        bool clearLogs,
        CancellationToken cancellationToken = default)
    {
        if (!confirm)
        {
            throw new ValidationException("Explicit confirmation (confirm=true) is required to reset registration.");
        }

        var existing = await personRepository.GetActivePersonAsync(cancellationToken);
        if (existing is not null)
        {
            await imageStorageService.DeleteProfileImageAsync(existing.ProfileImagePath, cancellationToken);
            await personRepository.DeleteAllAsync(cancellationToken);
        }

        if (clearLogs)
        {
            await logRepository.DeleteAllAsync(cancellationToken);
        }

        return new ResetRegistrationResponseDto(
            Success: true,
            Message: existing is null
                ? "No active registration existed. System is ready for fresh registration."
                : $"Registration for '{existing.FullName}' and stored biometric data have been permanently deleted.");
    }

    private static RegisteredProfileDto MapProfile(RegisteredPerson person) =>
        new(
            person.Id,
            person.FullName,
            person.Username,
            person.ModelName,
            ProfileImageApiUrl,
            person.CreatedAt,
            person.UpdatedAt);

    private static string BuildUsername(string? requestedUsername, string fullName)
    {
        var raw = string.IsNullOrWhiteSpace(requestedUsername) ? fullName : requestedUsername.Trim();
        var cleaned = NonAlphaNumericRegex().Replace(raw.ToLowerInvariant(), "_").Trim('_');
        if (string.IsNullOrEmpty(cleaned))
        {
            cleaned = "registered_user";
        }
        return cleaned.Length > 100 ? cleaned[..100] : cleaned;
    }

    private static string ResolveSafeExtension(string contentType, string fileName)
    {
        return contentType.ToLowerInvariant() switch
        {
            "image/png" => ".png",
            "image/webp" => ".webp",
            "image/bmp" => ".bmp",
            "image/jpeg" or "image/jpg" => ".jpg",
            _ => Path.GetExtension(fileName).ToLowerInvariant() switch
            {
                ".png" or ".webp" or ".bmp" or ".jpg" or ".jpeg" => Path.GetExtension(fileName).ToLowerInvariant(),
                _ => ".jpg"
            }
        };
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlphaNumericRegex();
}
