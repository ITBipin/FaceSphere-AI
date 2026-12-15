# Python Face AI Service (FastAPI + InsightFace + ONNX Runtime)

Real-time facial detection, quality assessment, 512-D ArcFace embedding generation, and cosine-similarity matching service.

## Features

- **Single startup model load** via InsightFace `buffalo_l` (`detection` + `recognition` modules).
- **Face registration endpoint** (`POST /api/face/register`): enforces exactly one clear face, validates sharpness/lighting/size, and returns a normalized 512-D embedding.
- **Face recognition endpoint** (`POST /api/face/recognize`): detects faces, rejects ambiguous multi-face or low-quality frames, computes cosine similarity against the registered embedding, and returns scaled bounding boxes and timing metrics.
- **Health endpoint** (`GET /health`): reports model load state, execution providers, and embedding dimensions.

## Running Locally

```powershell
cd face-ai-service
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

## Running Tests

```powershell
cd face-ai-service
.venv\Scripts\pytest.exe -v
```
