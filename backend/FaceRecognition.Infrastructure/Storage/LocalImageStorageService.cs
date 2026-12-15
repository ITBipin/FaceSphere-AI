using FaceRecognition.Application.Interfaces;
using Microsoft.Extensions.Options;

namespace FaceRecognition.Infrastructure.Storage;

public sealed class StorageOptions
{
    public const string SectionName = "Storage";
    public string ProfileImagesDirectory { get; set; } = "AppData/RegisteredFaces";
}

public sealed class LocalImageStorageService(IOptions<StorageOptions> options) : IImageStorageService
{
    private readonly string _baseDirectory = Path.GetFullPath(options.Value.ProfileImagesDirectory);

    public async Task<string> SaveProfileImageAsync(
        byte[] imageBytes,
        string extension,
        CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(_baseDirectory);
        var safeExt = extension.StartsWith('.') ? extension : $".{extension}";
        var fileName = $"registered_{Guid.NewGuid():N}{safeExt}";
        var fullPath = Path.Combine(_baseDirectory, fileName);

        await File.WriteAllBytesAsync(fullPath, imageBytes, cancellationToken);
        return fileName;
    }

    public async Task<byte[]?> ReadProfileImageAsync(
        string relativeOrFullPath,
        CancellationToken cancellationToken = default)
    {
        var resolved = ResolveSafePath(relativeOrFullPath);
        if (resolved is null || !File.Exists(resolved))
        {
            return null;
        }

        return await File.ReadAllBytesAsync(resolved, cancellationToken);
    }

    public Task DeleteProfileImageAsync(
        string relativeOrFullPath,
        CancellationToken cancellationToken = default)
    {
        var resolved = ResolveSafePath(relativeOrFullPath);
        if (resolved is not null && File.Exists(resolved))
        {
            File.Delete(resolved);
        }
        return Task.CompletedTask;
    }

    private string? ResolveSafePath(string path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return null;
        }

        var fileName = Path.GetFileName(path);
        var candidate = Path.GetFullPath(Path.Combine(_baseDirectory, fileName));
        return candidate.StartsWith(_baseDirectory, StringComparison.OrdinalIgnoreCase)
            ? candidate
            : null;
    }
}
