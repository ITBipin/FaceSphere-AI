# Setup Guide

## Prerequisites

- **Python**: 3.12+ (managed via `uv` or standard `venv`)
- **.NET SDK**: 10.0+
- **Node.js & Angular CLI**: Node 22+, `@angular/cli` 21+
- **SQL Server**: SQL Server 2022 (local `MSSQLSERVER` instance or Docker)

## 1. Database Setup

EF Core automatically creates and migrates `FaceRecognitionDB` when the .NET API starts (`Database:AutoMigrateOnStartup = true`), or you can run:

```powershell
cd backend
dotnet ef database update --project FaceRecognition.Infrastructure --startup-project FaceRecognition.API
```

Alternatively, execute `database/scripts/01_create_database.sql` via `sqlcmd` or SSMS.

## 2. Python AI Service (`http://localhost:8000`)

```powershell
cd face-ai-service
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

First startup downloads InsightFace `buffalo_l` into `face-ai-service/model_cache/`.

## 3. .NET 10 Web API (`http://localhost:5080`)

```powershell
cd backend
dotnet run --project FaceRecognition.API --launch-profile http
```

Swagger UI: `http://localhost:5080/swagger`

## 4. Angular 21 Frontend (`http://localhost:4200`)

```powershell
cd frontend/face-recognition-ui
npm install
npm start
```

Open `http://localhost:4200` in Chrome or Edge and allow camera permissions when prompted.
