namespace FaceRecognition.Application.Interfaces;

public interface IImageStorageService
{
    Task<string> SaveProfileImageAsync(byte[] imageBytes, string extension, CancellationToken cancellationToken = default);
    Task<byte[]?> ReadProfileImageAsync(string relativeOrFullPath, CancellationToken cancellationToken = default);
    Task DeleteProfileImageAsync(string relativeOrFullPath, CancellationToken cancellationToken = default);
}
