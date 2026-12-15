using FaceRecognition.Application.Interfaces;
using FaceRecognition.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace FaceRecognition.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IRegistrationService, RegistrationService>();
        services.AddScoped<IRecognitionService, RecognitionService>();
        return services;
    }
}
