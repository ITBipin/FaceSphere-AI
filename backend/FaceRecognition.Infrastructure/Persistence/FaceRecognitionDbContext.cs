using FaceRecognition.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FaceRecognition.Infrastructure.Persistence;

public sealed class FaceRecognitionDbContext(DbContextOptions<FaceRecognitionDbContext> options)
    : DbContext(options)
{
    public DbSet<RegisteredPerson> RegisteredPersons => Set<RegisteredPerson>();
    public DbSet<RecognitionLog> RecognitionLogs => Set<RecognitionLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<RegisteredPerson>(entity =>
        {
            entity.ToTable("RegisteredPerson");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.FullName)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(e => e.Username)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(e => e.ProfileImagePath)
                .HasMaxLength(500)
                .IsRequired();

            entity.Property(e => e.FaceEmbedding)
                .HasColumnType("varbinary(max)")
                .IsRequired();

            entity.Property(e => e.ModelName)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(e => e.CreatedAt)
                .HasColumnType("datetime2")
                .IsRequired();

            entity.Property(e => e.UpdatedAt)
                .HasColumnType("datetime2")
                .IsRequired();
        });

        modelBuilder.Entity<RecognitionLog>(entity =>
        {
            entity.ToTable("RecognitionLogs");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.RecognitionStatus)
                .HasMaxLength(30)
                .IsRequired();

            entity.Property(e => e.SimilarityScore)
                .HasColumnType("float");

            entity.Property(e => e.ProcessingTimeMs)
                .IsRequired();

            entity.Property(e => e.CreatedAt)
                .HasColumnType("datetime2")
                .IsRequired();

            entity.HasIndex(e => e.CreatedAt);
        });
    }
}
