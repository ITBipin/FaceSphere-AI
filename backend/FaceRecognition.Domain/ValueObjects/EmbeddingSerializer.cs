namespace FaceRecognition.Domain.ValueObjects;

public static class EmbeddingSerializer
{
    public static byte[] ToBytes(IReadOnlyList<float> embedding)
    {
        ArgumentNullException.ThrowIfNull(embedding);
        if (embedding.Count == 0)
        {
            throw new ArgumentException("Embedding cannot be empty.", nameof(embedding));
        }

        var floats = embedding as float[] ?? embedding.ToArray();
        var bytes = new byte[floats.Length * sizeof(float)];
        Buffer.BlockCopy(floats, 0, bytes, 0, bytes.Length);
        return bytes;
    }

    public static float[] FromBytes(byte[] bytes)
    {
        ArgumentNullException.ThrowIfNull(bytes);
        if (bytes.Length == 0 || bytes.Length % sizeof(float) != 0)
        {
            throw new ArgumentException("Invalid binary embedding payload.", nameof(bytes));
        }

        var floats = new float[bytes.Length / sizeof(float)];
        Buffer.BlockCopy(bytes, 0, floats, 0, bytes.Length);
        return floats;
    }
}
