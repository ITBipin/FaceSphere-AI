using FaceRecognition.Application.Interfaces;
using FaceRecognition.Infrastructure.AiService;
using FaceRecognition.Infrastructure.Persistence;
using FaceRecognition.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace FaceRecognition.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured.");

        services.AddDbContext<FaceRecognitionDbContext>(options =>
            options.UseSqlServer(connectionString, sql =>
            {
                sql.MigrationsAssembly(typeof(FaceRecognitionDbContext).Assembly.FullName);
                sql.EnableRetryOnFailure(maxRetryCount: 3);
            }));

        services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));
        services.Configure<FaceAiOptions>(configuration.GetSection(FaceAiOptions.SectionName));

        var aiOptions = configuration.GetSection(FaceAiOptions.SectionName).Get<FaceAiOptions>()
            ?? new FaceAiOptions();

        services.AddHttpClient<IFaceAiClient, FaceAiClient>(client =>
        {
            client.BaseAddress = new Uri(aiOptions.BaseUrl);
            client.Timeout = TimeSpan.FromSeconds(Math.Max(5, aiOptions.TimeoutSeconds));
        });

        services.AddScoped<IRegisteredPersonRepository, RegisteredPersonRepository>();
        services.AddScoped<IRecognitionLogRepository, RecognitionLogRepository>();
        services.AddSingleton<IImageStorageService, LocalImageStorageService>();

        return services;
    }
}
