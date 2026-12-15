-- Idempotent SQL Server setup script for FaceRecognitionDB
IF DB_ID(N'FaceRecognitionDB') IS NULL
BEGIN
    CREATE DATABASE [FaceRecognitionDB];
END
GO

USE [FaceRecognitionDB];
GO

IF OBJECT_ID(N'dbo.RegisteredPerson', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[RegisteredPerson] (
        [Id] INT IDENTITY(1,1) NOT NULL,
        [FullName] NVARCHAR(150) NOT NULL,
        [Username] NVARCHAR(100) NOT NULL,
        [ProfileImagePath] NVARCHAR(500) NOT NULL,
        [FaceEmbedding] VARBINARY(MAX) NOT NULL,
        [ModelName] NVARCHAR(100) NOT NULL,
        [CreatedAt] DATETIME2 NOT NULL,
        [UpdatedAt] DATETIME2 NOT NULL,
        CONSTRAINT [PK_RegisteredPerson] PRIMARY KEY CLUSTERED ([Id] ASC)
    );
END
GO

IF OBJECT_ID(N'dbo.RecognitionLogs', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[RecognitionLogs] (
        [Id] BIGINT IDENTITY(1,1) NOT NULL,
        [RecognitionStatus] NVARCHAR(30) NOT NULL,
        [SimilarityScore] FLOAT NULL,
        [ProcessingTimeMs] INT NOT NULL,
        [CreatedAt] DATETIME2 NOT NULL,
        CONSTRAINT [PK_RecognitionLogs] PRIMARY KEY CLUSTERED ([Id] ASC)
    );

    CREATE NONCLUSTERED INDEX [IX_RecognitionLogs_CreatedAt]
        ON [dbo].[RecognitionLogs] ([CreatedAt] DESC);
END
GO
