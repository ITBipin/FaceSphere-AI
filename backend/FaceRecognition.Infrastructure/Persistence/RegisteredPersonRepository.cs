using FaceRecognition.Application.Interfaces;
using FaceRecognition.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FaceRecognition.Infrastructure.Persistence;

public sealed class RegisteredPersonRepository(FaceRecognitionDbContext dbContext)
    : IRegisteredPersonRepository
{
    public Task<RegisteredPerson?> GetActivePersonAsync(CancellationToken cancellationToken = default)
    {
        return dbContext.RegisteredPersons
            .AsNoTracking()
            .OrderBy(p => p.Id)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<RegisteredPerson> AddAsync(RegisteredPerson person, CancellationToken cancellationToken = default)
    {
        dbContext.RegisteredPersons.Add(person);
        await dbContext.SaveChangesAsync(cancellationToken);
        return person;
    }

    public async Task DeleteAllAsync(CancellationToken cancellationToken = default)
    {
        await dbContext.RegisteredPersons.ExecuteDeleteAsync(cancellationToken);
    }
}
