using FaceRecognition.Application.Interfaces;
using FaceRecognition.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FaceRecognition.Infrastructure.Persistence;

public sealed class RecognitionLogRepository(FaceRecognitionDbContext dbContext)
    : IRecognitionLogRepository
{
    public async Task AddAsync(RecognitionLog log, CancellationToken cancellationToken = default)
    {
        dbContext.RecognitionLogs.Add(log);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RecognitionLog>> GetRecentAsync(int take, CancellationToken cancellationToken = default)
    {
        return await dbContext.RecognitionLogs
            .AsNoTracking()
            .OrderByDescending(l => l.CreatedAt)
            .ThenByDescending(l => l.Id)
            .Take(take)
            .ToListAsync(cancellationToken);
    }

    public async Task<(int Total, int Matched, int Unmatched, int NoFace, DateTime? LastAt)> GetStatsAsync(
        CancellationToken cancellationToken = default)
    {
        var total = await dbContext.RecognitionLogs.CountAsync(cancellationToken);
        if (total == 0)
        {
            return (0, 0, 0, 0, null);
        }

        var matched = await dbContext.RecognitionLogs
            .CountAsync(l => l.RecognitionStatus == "RECORD_MATCHED", cancellationToken);

        var noFace = await dbContext.RecognitionLogs
            .CountAsync(l => l.RecognitionStatus == "NO_FACE_DETECTED", cancellationToken);

        var unmatched = total - matched - noFace;
        var lastAt = await dbContext.RecognitionLogs
            .OrderByDescending(l => l.CreatedAt)
            .Select(l => (DateTime?)l.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        return (total, matched, unmatched, noFace, lastAt);
    }

    public async Task DeleteAllAsync(CancellationToken cancellationToken = default)
    {
        await dbContext.RecognitionLogs.ExecuteDeleteAsync(cancellationToken);
    }
}
