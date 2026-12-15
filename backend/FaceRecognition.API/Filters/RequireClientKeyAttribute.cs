using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace FaceRecognition.API.Filters;

public sealed class SecurityOptions
{
    public const string SectionName = "Security";
    public bool RequireClientKey { get; set; } = true;
    public string ClientApiKey { get; set; } = "FaceSphere-Local-MVP-Key-2026";
}

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class RequireClientKeyAttribute : Attribute, IAsyncActionFilter
{
    public const string HeaderName = "X-Client-Key";

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var options = context.HttpContext.RequestServices
            .GetRequiredService<IOptions<SecurityOptions>>().Value;

        if (!options.RequireClientKey)
        {
            await next();
            return;
        }

        if (!context.HttpContext.Request.Headers.TryGetValue(HeaderName, out var providedKey) ||
            string.IsNullOrWhiteSpace(providedKey))
        {
            context.Result = new UnauthorizedObjectResult(new
            {
                status = 401,
                error = $"Missing required '{HeaderName}' header for protected biometric endpoint."
            });
            return;
        }

        var expectedBytes = Encoding.UTF8.GetBytes(options.ClientApiKey);
        var actualBytes = Encoding.UTF8.GetBytes(providedKey.ToString());

        if (expectedBytes.Length != actualBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes))
        {
            context.Result = new ObjectResult(new
            {
                status = 403,
                error = "Invalid client key for protected biometric endpoint."
            })
            {
                StatusCode = StatusCodes.Status403Forbidden
            };
            return;
        }

        await next();
    }
}
