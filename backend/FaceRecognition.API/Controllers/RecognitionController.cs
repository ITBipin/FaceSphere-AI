using FaceRecognition.API.Models;
using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace FaceRecognition.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class RecognitionController(
    IRecognitionService recognitionService,
    IOptions<UploadLimitsOptions> uploadLimits,
    ILogger<RecognitionController> logger) : ControllerBase
{
    [HttpPost("identify")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(IdentifyFaceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IdentifyFaceResponseDto>> Identify(
        [FromForm] IdentifyFaceFormRequest request,
        CancellationToken cancellationToken)
    {
        var (bytes, contentType, fileName) = await ImageUploadValidator.ReadAndValidateAsync(
            request.Frame,
            uploadLimits.Value.MaxImageBytes,
            cancellationToken);

        var result = await recognitionService.IdentifyAsync(
            bytes,
            fileName,
            contentType,
            request.SimilarityThreshold,
            request.MinFaceSize,
            request.QualityThreshold,
            cancellationToken);

        logger.LogDebug(
            "Recognition completed: Status={Status}, Similarity={Similarity}, TimeMs={TimeMs}",
            result.MatchStatus,
            result.SimilarityScore,
            result.ProcessingTimeMs);

        return Ok(result);
    }

    [HttpGet("history")]
    [ProducesResponseType(typeof(RecognitionHistorySummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RecognitionHistorySummaryDto>> GetHistory(
        [FromQuery] int take = 50,
        CancellationToken cancellationToken = default)
    {
        var history = await recognitionService.GetHistoryAsync(take, cancellationToken);
        return Ok(history);
    }
}
