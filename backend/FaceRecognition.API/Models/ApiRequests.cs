using System.ComponentModel.DataAnnotations;
using DomainValidationException = FaceRecognition.Domain.Exceptions.ValidationException;

namespace FaceRecognition.API.Models;

public sealed class UploadLimitsOptions
{
    public const string SectionName = "UploadLimits";
    public long MaxImageBytes { get; set; } = 5 * 1024 * 1024;
}

public sealed class RegisterFaceFormRequest
{
    [Required]
    [StringLength(150, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;

    [StringLength(100)]
    public string? Username { get; set; }

    public bool BiometricConsentAccepted { get; set; }

    [Required]
    public IFormFile Image { get; set; } = default!;

    [Range(40, 600)]
    public int? MinFaceSize { get; set; }

    [Range(0.1, 0.95)]
    public double? QualityThreshold { get; set; }
}

public sealed class IdentifyFaceFormRequest
{
    [Required]
    public IFormFile Frame { get; set; } = default!;

    [Range(0.1, 0.95)]
    public double? SimilarityThreshold { get; set; }

    [Range(40, 600)]
    public int? MinFaceSize { get; set; }

    [Range(0.1, 0.95)]
    public double? QualityThreshold { get; set; }
}

public static class ImageUploadValidator
{
    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/bmp"
    };

    public static async Task<(byte[] Bytes, string ContentType, string FileName)> ReadAndValidateAsync(
        IFormFile? file,
        long maxBytes,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            throw new DomainValidationException("An image file is required.");
        }

        if (file.Length > maxBytes)
        {
            throw new DomainValidationException(
                $"Uploaded image exceeds maximum allowed size of {maxBytes / (1024 * 1024)} MB.");
        }

        var contentType = string.IsNullOrWhiteSpace(file.ContentType)
            ? "application/octet-stream"
            : file.ContentType;

        if (!AllowedContentTypes.Contains(contentType))
        {
            throw new DomainValidationException(
                $"Unsupported image content type '{contentType}'. Allowed: JPEG, PNG, WEBP, BMP.");
        }

        await using var ms = new MemoryStream((int)file.Length);
        await file.CopyToAsync(ms, cancellationToken);
        var bytes = ms.ToArray();

        if (!HasValidImageSignature(bytes))
        {
            throw new DomainValidationException("Uploaded file content does not match a supported image format.");
        }

        return (bytes, contentType, Path.GetFileName(file.FileName));
    }

    private static bool HasValidImageSignature(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length < 12)
        {
            return false;
        }

        // JPEG: FF D8 FF
        if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return true;
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47)
        {
            return true;
        }

        // BMP: 42 4D
        if (bytes[0] == 0x42 && bytes[1] == 0x4D)
        {
            return true;
        }

        // WEBP: RIFF....WEBP
        if (bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            return true;
        }

        return false;
    }
}
