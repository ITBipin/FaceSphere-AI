from typing import Literal, Optional
from pydantic import BaseModel, Field


class BoundingBoxDto(BaseModel):
    x: int
    y: int
    width: int
    height: int
    confidence: float = 0.0
    is_match: Optional[bool] = None
    label: Optional[str] = None


class ImageQualityDto(BaseModel):
    is_acceptable: bool
    quality_score: float = Field(ge=0.0, le=1.0)
    blur_score: float
    brightness_score: float
    face_width: int
    face_height: int
    detection_confidence: float
    reasons: list[str] = Field(default_factory=list)


class RegisterFaceResponse(BaseModel):
    success: bool
    face_detected: bool
    face_count: int
    image_quality: Optional[ImageQualityDto] = None
    face_embedding: Optional[list[float]] = None
    embedding_dimension: int = 0
    model_name: str
    bounding_box: Optional[BoundingBoxDto] = None
    image_width: int = 0
    image_height: int = 0
    processing_time_ms: int = 0
    message: str


RecognitionStatusType = Literal[
    "RECORD_MATCHED",
    "RECORD_UNMATCHED",
    "NO_FACE_DETECTED",
    "LOW_IMAGE_QUALITY",
    "MULTIPLE_FACES_DETECTED",
]


class RecognizeFaceResponse(BaseModel):
    face_detected: bool
    face_count: int
    match_status: RecognitionStatusType
    is_match: bool
    similarity_score: Optional[float] = None
    threshold_used: float
    bounding_box: Optional[BoundingBoxDto] = None
    bounding_boxes: list[BoundingBoxDto] = Field(default_factory=list)
    image_quality: Optional[ImageQualityDto] = None
    image_width: int = 0
    image_height: int = 0
    processing_time_ms: int = 0
    model_name: str
    recognition_message: str
    liveness_notice: str = (
        "Prototype uses 2D RGB embeddings without hardware liveness/PAD; "
        "do not rely on it to reject printed photos or screen replays."
    )


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_name: str
    execution_providers: list[str]
    embedding_dimension: int
