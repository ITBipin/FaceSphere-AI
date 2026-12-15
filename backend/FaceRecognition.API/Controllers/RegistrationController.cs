using FaceRecognition.API.Filters;
using FaceRecognition.API.Models;
using FaceRecognition.Application.DTOs;
using FaceRecognition.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace FaceRecognition.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class RegistrationController(
    IRegistrationService registrationService,
    IOptions<UploadLimitsOptions> uploadLimits,
    ILogger<RegistrationController> logger) : ControllerBase
{
    [HttpPost("register")]
    [RequireClientKey]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(RegisterFaceResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RegisterFaceResponseDto>> Register(
        [FromForm] RegisterFaceFormRequest request,
        CancellationToken cancellationToken)
    {
        var (bytes, contentType, fileName) = await ImageUploadValidator.ReadAndValidateAsync(
            request.Image,
            uploadLimits.Value.MaxImageBytes,
            cancellationToken);

        logger.LogInformation(
            "Processing single-person registration for '{FullName}' (bytes={Bytes}, consent={Consent})",
            request.FullName,
            bytes.Length,
            request.BiometricConsentAccepted);

        var result = await registrationService.RegisterAsync(
            request.FullName,
            request.Username,
            request.BiometricConsentAccepted,
            bytes,
            fileName,
            contentType,
            request.MinFaceSize,
            request.QualityThreshold,
            cancellationToken);

        return Ok(result);
    }

    [HttpGet("profile")]
    [ProducesResponseType(typeof(RegisteredProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RegisteredProfileDto>> GetProfile(CancellationToken cancellationToken)
    {
        var profile = await registrationService.GetProfileAsync(cancellationToken);
        return Ok(profile);
    }

    [HttpGet("profile-image")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetProfileImage(CancellationToken cancellationToken)
    {
        var (bytes, contentType) = await registrationService.GetProfileImageAsync(cancellationToken);
        return File(bytes, contentType);
    }

    [HttpGet("status")]
    [ProducesResponseType(typeof(RegistrationStatusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<RegistrationStatusDto>> GetStatus(CancellationToken cancellationToken)
    {
        var status = await registrationService.GetStatusAsync(cancellationToken);
        return Ok(status);
    }

    [HttpDelete("reset")]
    [RequireClientKey]
    [ProducesResponseType(typeof(ResetRegistrationResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ResetRegistrationResponseDto>> Reset(
        [FromQuery] bool confirm = false,
        [FromQuery] bool clearLogs = false,
        CancellationToken cancellationToken = default)
    {
        logger.LogWarning("Registration reset requested (confirm={Confirm}, clearLogs={ClearLogs})", confirm, clearLogs);
        var result = await registrationService.ResetAsync(confirm, clearLogs, cancellationToken);
        return Ok(result);
    }
}
