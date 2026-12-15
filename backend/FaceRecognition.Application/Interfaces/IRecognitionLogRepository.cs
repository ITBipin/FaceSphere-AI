using FaceRecognition.Domain.Entities;

namespace FaceRecognition.Application.Interfaces;

public interface IRecognitionLogRepository
{
    Task AddAsync(RecognitionLog log, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RecognitionLog>> GetRecentAsync(int take, CancellationToken cancellationToken = default);
    Task<(int Total, int Matched, int Unmatched, int NoFace, DateTime? LastAt)> GetStatsAsync(CancellationToken cancellationToken = default);
    Task DeleteAllAsync(CancellationToken cancellationToken = default);
}
