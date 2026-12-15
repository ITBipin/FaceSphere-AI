# System Architecture

## Overview

```
Angular 21 UI (port 4200)
   │  Webcam (MediaDevices + Canvas)
   │  Voice Output (Web SpeechSynthesis)
   │  HTTPS / HTTP REST + X-Client-Key
   ▼
ASP.NET Core 10 Web API (port 5080 / 7080)
   ├── Clean Architecture: Domain / Application / Infrastructure / API
   ├── SQL Server (FaceRecognitionDB: RegisteredPerson, RecognitionLogs)
   └── Private Profile Image Storage (AppData/RegisteredFaces)
   │  Multipart HTTP (IFaceAiClient)
   ▼
Python 3.12 FastAPI AI Service (port 8000)
   ├── InsightFace buffalo_l (RetinaFace/SCRFD Detection + ArcFace ResNet50 512-D)
   ├── ONNX Runtime (CPUExecutionProvider / optional CUDAExecutionProvider)
   ├── Image Quality Gate (illumination-normalized Laplacian blur, brightness, face size)
   └── Cosine Similarity Matcher
```

## Key Design Decisions

1. **Single-Person MVP Enforcement**: `RegistrationService` enforces at most one active record in `RegisteredPerson`. Re-registration requires explicit reset (`DELETE /api/registration/reset?confirm=true`).
2. **No Frame Overlap & Clean Cancellation**: Angular Live Recognition uses an in-flight request flag, a session generation counter, and RxJS `takeUntil` so requests never pile up and stale responses are discarded when stopping the camera.
3. **Ambiguous Multi-Face Rejection**: When `face_count > 1`, both registration and recognition reject/unmatch the frame (`MULTIPLE_FACES_DETECTED`), preventing an unknown person in view from piggybacking on a matched face.
4. **No Unknown Image Retention**: Live recognition frames are decoded in memory only and never written to disk or SQL Server.
5. **Non-Calibrated Similarity Reporting**: Cosine similarity scores (`[-1, 1]`) are displayed alongside threshold checks with an explicit disclaimer that percentage display values are not calibrated probabilities.
