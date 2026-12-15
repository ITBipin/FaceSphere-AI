# Single-Person AI Face Recognition Prototype (FaceSphere AI)

A complete, real-time, single-person AI facial recognition MVP built with **Angular 21**, **ASP.NET Core 10 Web API**, **SQL Server**, and **Python FastAPI + InsightFace (ONNX Runtime)**.

## Architecture

```
Angular 21 UI  ──▶  ASP.NET Core 10 Web API  ──▶  Python FastAPI (InsightFace)
  (Webcam &           (Clean Architecture,           (RetinaFace + ArcFace 512-D
   Voice Output)       EF Core + SQL Server)          Cosine Similarity)
```

## Project Structure

```text
FaceSphere AI/
├── backend/
│   ├── FaceRecognition.API/            # Controllers, Swagger, Security Filter, Exception Middleware
│   ├── FaceRecognition.Application/    # DTOs, Service Interfaces, Registration & Recognition Services
│   ├── FaceRecognition.Domain/         # Entities, EmbeddingSerializer, Domain Exceptions
│   ├── FaceRecognition.Infrastructure/ # EF Core DbContext, Migrations, Repositories, FaceAiClient, Storage
│   ├── Dockerfile
│   └── FaceRecognition.sln
├── frontend/
│   └── face-recognition-ui/            # Angular 21 + Angular Material UI + SpeechSynthesis Voice Feedback
├── face-ai-service/
│   ├── app/
│   │   ├── main.py                     # FastAPI endpoints (/health, /api/face/register, /api/face/recognize)
│   │   ├── config.py                   # Threshold & InsightFace settings
│   │   ├── models/                     # Single-load FaceAnalysisEngine
│   │   ├── schemas/                    # Pydantic request/response contracts
│   │   └── services/                   # Detector, Embedding, Matcher, Quality Gate
│   ├── tests/                          # Pytest suite (unit + real InsightFace API tests)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── README.md
├── database/
│   └── scripts/01_create_database.sql  # Idempotent SQL Server DDL
├── docker/
│   └── docker-compose.yml
└── docs/
    ├── architecture.md
    ├── database-design.md
    └── setup-guide.md
```

## Quick Start (All 3 Services)

### 1. Start Python AI Service (Terminal 1)

```powershell
cd face-ai-service
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

### 2. Start .NET 10 Web API (Terminal 2)

```powershell
cd backend
dotnet ef database update --project FaceRecognition.Infrastructure --startup-project FaceRecognition.API
dotnet run --project FaceRecognition.API --launch-profile http
```

- API Base URL: `http://localhost:5080`
- Swagger UI: `http://localhost:5080/swagger`
- Health Check: `http://localhost:5080/api/health`

### 3. Start Angular 21 Frontend (Terminal 3)

```powershell
cd frontend/face-recognition-ui
npm install
npm start
```

Open `http://localhost:4200`.

## Running Automated Tests

- **Python AI Service Tests**:
  ```powershell
  cd face-ai-service
  .venv\Scripts\pytest.exe -v
  ```
- **Angular Frontend Tests & Build**:
  ```powershell
  cd frontend/face-recognition-ui
  npx ng test --watch=false
  npm run build
  ```
- **.NET 10 Backend Build**:
  ```powershell
  cd backend
  dotnet build FaceRecognition.sln
  ```

## Known Limitations (Important)

1. **No Hardware Liveness / Presentation-Attack Detection (PAD)**: This prototype evaluates 2D RGB webcam frames using ArcFace embeddings. It does **not** reliably distinguish a live face from a printed photo or a high-resolution phone/tablet screen replay. Do not treat it as high-assurance identity verification without adding dedicated PAD/depth/IR sensors or challenge-response liveness.
2. **Cosine Similarity Score Is Not a Calibrated Probability**: The displayed match percentage is derived from normalized ArcFace cosine similarity (`0.45` default threshold) and is not a calibrated statistical probability.
3. **Environmental Factors**: Extreme backlight, heavy motion blur, or faces smaller than `80x80` pixels are intentionally rejected by the quality gate (`LOW_IMAGE_QUALITY`) rather than matched.
