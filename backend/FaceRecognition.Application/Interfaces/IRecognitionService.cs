using FaceRecognition.Application.DTOs;

namespace FaceRecognition.Application.Interfaces;

public interface IRecognitionService
{
    Task<IdentifyFaceResponseDto> IdentifyAsync(
        byte[] frameBytes,
        string fileName,
        string contentType,
        double? similarityThreshold,
        int? minFaceSize,
        double? qualityThreshold,
        CancellationToken cancellationToken = default);

    Task<RecognitionHistorySummaryDto> GetHistoryAsync(int take = 50, CancellationToken cancellationToken = default);
}
