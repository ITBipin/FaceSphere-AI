namespace FaceRecognition.Domain.Entities;

public sealed class RegisteredPerson
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
    public string ProfileImagePath { get; set; } = string.Empty;
    public byte[] FaceEmbedding { get; set; } = [];
    public string ModelName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
