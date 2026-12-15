# Database Design — `FaceRecognitionDB`

## Entity-Relationship Overview

### Table: `RegisteredPerson`

Stores the single active registered user's identity, restricted profile image path, and 512-D ArcFace embedding (`float32[512]` serialized as 2,048 bytes in `varbinary(max)`).

| Column | SQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `int` | `PRIMARY KEY, IDENTITY(1,1)` | Row identifier |
| `FullName` | `nvarchar(150)` | `NOT NULL` | Display name spoken in voice greeting |
| `Username` | `nvarchar(100)` | `NOT NULL` | Normalized handle |
| `ProfileImagePath` | `nvarchar(500)` | `NOT NULL` | Filename under private `AppData/RegisteredFaces` |
| `FaceEmbedding` | `varbinary(max)` | `NOT NULL` | 512-D L2-normalized float32 vector (2,048 bytes) |
| `ModelName` | `nvarchar(100)` | `NOT NULL` | Model identifier (`insightface:buffalo_l:arcface_r50`) |
| `CreatedAt` | `datetime2` | `NOT NULL` | UTC creation timestamp |
| `UpdatedAt` | `datetime2` | `NOT NULL` | UTC update timestamp |

### Table: `RecognitionLogs`

Audits live recognition attempts without saving webcam images.

| Column | SQL Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `bigint` | `PRIMARY KEY, IDENTITY(1,1)` | Log entry identifier |
| `RecognitionStatus` | `nvarchar(30)` | `NOT NULL` | `RECORD_MATCHED`, `RECORD_UNMATCHED`, `NO_FACE_DETECTED`, `LOW_IMAGE_QUALITY`, `MULTIPLE_FACES_DETECTED` |
| `SimilarityScore` | `float` | `NULL` | Cosine similarity score when a clear single/primary face was evaluated |
| `ProcessingTimeMs` | `int` | `NOT NULL` | End-to-end backend + AI latency in ms |
| `CreatedAt` | `datetime2` | `NOT NULL, INDEX` | UTC timestamp |

## Migrations

EF Core migrations live in `backend/FaceRecognition.Infrastructure/Persistence/Migrations/`.
SQL DDL fallback script lives in `database/scripts/01_create_database.sql`.
