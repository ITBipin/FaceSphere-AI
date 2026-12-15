from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Single-Person Face Recognition AI Service"
    app_version: str = "1.0.0"
    host: str = "0.0.0.0"
    port: int = 8000

    # InsightFace configuration
    insightface_model_name: str = "buffalo_l"
    insightface_root: str = str(Path(__file__).resolve().parent.parent / "model_cache")
    det_size_width: int = 640
    det_size_height: int = 640
    det_thresh: float = 0.5
    use_gpu: bool = False

    # Recognition and quality defaults
    default_similarity_threshold: float = 0.45
    default_min_face_size: int = 80
    default_blur_threshold: float = 45.0
    default_quality_threshold: float = 0.40
    min_brightness: float = 35.0
    max_brightness: float = 235.0
    max_image_bytes: int = 10 * 1024 * 1024  # 10 MB

    model_config = SettingsConfigDict(
        env_prefix="FACE_AI_",
        env_file=".env",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
