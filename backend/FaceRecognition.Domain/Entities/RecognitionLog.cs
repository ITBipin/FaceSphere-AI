namespace FaceRecognition.Domain.Entities;

public sealed class RecognitionLog
{
    public long Id { get; set; }
    public string RecognitionStatus { get; set; } = string.Empty;
    public double? SimilarityScore { get; set; }
    public int ProcessingTimeMs { get; set; }
    public DateTime CreatedAt { get; set; }
}
