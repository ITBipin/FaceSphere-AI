using FaceRecognition.Domain.Entities;

namespace FaceRecognition.Application.Interfaces;

public interface IRegisteredPersonRepository
{
    Task<RegisteredPerson?> GetActivePersonAsync(CancellationToken cancellationToken = default);
    Task<RegisteredPerson> AddAsync(RegisteredPerson person, CancellationToken cancellationToken = default);
    Task DeleteAllAsync(CancellationToken cancellationToken = default);
}
