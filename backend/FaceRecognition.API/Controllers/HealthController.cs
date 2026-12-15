using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using FaceRecognition.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace FaceRecognition.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class HealthController(
    FaceRecognitionDbContext dbContext,
    IFaceAiClient faceAiClient) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(HealthStatusDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(HealthStatusDto), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<HealthStatusDto>> Get(CancellationToken cancellationToken)
    {
        bool dbConnected;
        try
        {
            dbConnected = await dbContext.Database.CanConnectAsync(cancellationToken);
        }
        catch
        {
            dbConnected = false;
        }

        var aiHealth = await faceAiClient.GetHealthAsync(cancellationToken);
        var overallHealthy = dbConnected && aiHealth.IsHealthy && aiHealth.ModelLoaded;

        var dto = new HealthStatusDto(
            Status: overallHealthy ? "Healthy" : "Degraded",
            DatabaseConnected: dbConnected,
            AiServiceHealthy: aiHealth.IsHealthy,
            AiModelLoaded: aiHealth.ModelLoaded,
            AiModelName: aiHealth.ModelName,
            TimestampUtc: DateTime.UtcNow);

        return overallHealthy ? Ok(dto) : StatusCode(StatusCodes.Status503ServiceUnavailable, dto);
    }
}
