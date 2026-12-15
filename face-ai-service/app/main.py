from contextlib import asynccontextmanager
import logging
import time
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.models.face_analysis_loader import FaceAnalysisEngine
from app.schemas.recognition_schema import (
    HealthResponse,
    RecognizeFaceResponse,
    RegisterFaceResponse,
)
from app.services.face_detector import decode_image_bytes, detect_faces_with_embeddings
from app.services.face_embedding import normalize_embedding, parse_registered_embedding
from app.services.face_matcher import compute_cosine_similarity, is_similarity_match
from app.services.image_quality import assess_face_quality

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)

settings = get_settings()
engine = FaceAnalysisEngine(settings)


@asynccontextmanager
async def lifespan(_: FastAPI):
    engine.load()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


async def _read_and_decode_image(file: UploadFile):
    content = await file.read()
    if len(content) > settings.max_image_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds maximum allowed size of {settings.max_image_bytes // (1024 * 1024)} MB.",
        )
    try:
        return decode_image_bytes(content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="healthy" if engine.is_loaded else "initializing",
        model_loaded=engine.is_loaded,
        model_name=engine.model_name,
        execution_providers=engine.execution_providers,
        embedding_dimension=engine.embedding_dimension,
    )


@app.post("/api/face/register", response_model=RegisterFaceResponse)
async def register_face(
    image: UploadFile = File(...),
    min_face_size: Optional[int] = Form(default=None),
    quality_threshold: Optional[float] = Form(default=None),
    blur_threshold: Optional[float] = Form(default=None),
) -> RegisterFaceResponse:
    start = time.perf_counter()
    image_bgr = await _read_and_decode_image(image)
    img_h, img_w = image_bgr.shape[:2]

    eff_min_face = min_face_size if min_face_size is not None else settings.default_min_face_size
    eff_quality = (
        quality_threshold if quality_threshold is not None else settings.default_quality_threshold
    )
    eff_blur = blur_threshold if blur_threshold is not None else settings.default_blur_threshold

    faces = detect_faces_with_embeddings(engine, image_bgr)
    face_count = len(faces)
    elapsed_ms = lambda: int((time.perf_counter() - start) * 1000)

    if face_count == 0:
        return RegisterFaceResponse(
            success=False,
            face_detected=False,
            face_count=0,
            model_name=engine.model_name,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            message="No face detected. Please look directly at the camera with good lighting.",
        )

    if face_count > 1:
        return RegisterFaceResponse(
            success=False,
            face_detected=True,
            face_count=face_count,
            model_name=engine.model_name,
            bounding_box=faces[0].bounding_box,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            message=(
                f"Detected {face_count} faces. Single-person registration requires "
                "exactly one person in the frame."
            ),
        )

    primary = faces[0]
    quality = assess_face_quality(
        image_bgr=image_bgr,
        bbox_xyxy=primary.bbox_xyxy,
        det_score=primary.det_score,
        min_face_size=eff_min_face,
        blur_threshold=eff_blur,
        quality_threshold=eff_quality,
        min_brightness=settings.min_brightness,
        max_brightness=settings.max_brightness,
    )

    if not quality.is_acceptable:
        return RegisterFaceResponse(
            success=False,
            face_detected=True,
            face_count=1,
            image_quality=quality,
            model_name=engine.model_name,
            bounding_box=primary.bounding_box,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            message="Image quality is insufficient for registration: " + " ".join(quality.reasons),
        )

    norm_embedding = normalize_embedding(primary.normed_embedding)
    return RegisterFaceResponse(
        success=True,
        face_detected=True,
        face_count=1,
        image_quality=quality,
        face_embedding=[round(float(v), 8) for v in norm_embedding.tolist()],
        embedding_dimension=int(norm_embedding.size),
        model_name=engine.model_name,
        bounding_box=primary.bounding_box,
        image_width=img_w,
        image_height=img_h,
        processing_time_ms=elapsed_ms(),
        message="Face validated and facial embedding generated successfully.",
    )


@app.post("/api/face/recognize", response_model=RecognizeFaceResponse)
async def recognize_face(
    image: UploadFile = File(...),
    registered_embedding: str = Form(...),
    threshold: Optional[float] = Form(default=None),
    min_face_size: Optional[int] = Form(default=None),
    quality_threshold: Optional[float] = Form(default=None),
    blur_threshold: Optional[float] = Form(default=None),
) -> RecognizeFaceResponse:
    start = time.perf_counter()
    image_bgr = await _read_and_decode_image(image)
    img_h, img_w = image_bgr.shape[:2]

    try:
        target_embedding = parse_registered_embedding(
            registered_embedding, expected_dim=engine.embedding_dimension
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    eff_threshold = (
        threshold if threshold is not None else settings.default_similarity_threshold
    )
    eff_min_face = min_face_size if min_face_size is not None else settings.default_min_face_size
    eff_quality = (
        quality_threshold if quality_threshold is not None else settings.default_quality_threshold
    )
    eff_blur = blur_threshold if blur_threshold is not None else settings.default_blur_threshold

    faces = detect_faces_with_embeddings(engine, image_bgr)
    face_count = len(faces)
    elapsed_ms = lambda: int((time.perf_counter() - start) * 1000)

    if face_count == 0:
        return RecognizeFaceResponse(
            face_detected=False,
            face_count=0,
            match_status="NO_FACE_DETECTED",
            is_match=False,
            similarity_score=None,
            threshold_used=eff_threshold,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            model_name=engine.model_name,
            recognition_message="No face detected. Please look at the camera.",
        )

    # Evaluate multiple faces safely: never match if additional faces create ambiguity
    if face_count > 1:
        boxes = []
        best_sim = -1.0
        for f in faces:
            sim = compute_cosine_similarity(f.normed_embedding, target_embedding)
            best_sim = max(best_sim, sim)
            box = f.bounding_box.model_copy(
                update={
                    "is_match": False,
                    "label": "Ambiguous (Multiple Faces)",
                }
            )
            boxes.append(box)

        return RecognizeFaceResponse(
            face_detected=True,
            face_count=face_count,
            match_status="MULTIPLE_FACES_DETECTED",
            is_match=False,
            similarity_score=round(best_sim, 4),
            threshold_used=eff_threshold,
            bounding_box=boxes[0],
            bounding_boxes=boxes,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            model_name=engine.model_name,
            recognition_message=(
                f"Multiple faces detected ({face_count}). "
                "Single-person mode requires only one person in view."
            ),
        )

    primary = faces[0]
    quality = assess_face_quality(
        image_bgr=image_bgr,
        bbox_xyxy=primary.bbox_xyxy,
        det_score=primary.det_score,
        min_face_size=eff_min_face,
        blur_threshold=eff_blur,
        quality_threshold=eff_quality,
        min_brightness=settings.min_brightness,
        max_brightness=settings.max_brightness,
    )

    if not quality.is_acceptable:
        box = primary.bounding_box.model_copy(
            update={"is_match": False, "label": "Low Quality"}
        )
        return RecognizeFaceResponse(
            face_detected=True,
            face_count=1,
            match_status="LOW_IMAGE_QUALITY",
            is_match=False,
            similarity_score=None,
            threshold_used=eff_threshold,
            bounding_box=box,
            bounding_boxes=[box],
            image_quality=quality,
            image_width=img_w,
            image_height=img_h,
            processing_time_ms=elapsed_ms(),
            model_name=engine.model_name,
            recognition_message="Low image quality: " + " ".join(quality.reasons),
        )

    similarity = compute_cosine_similarity(primary.normed_embedding, target_embedding)
    matched = is_similarity_match(similarity, eff_threshold)
    status = "RECORD_MATCHED" if matched else "RECORD_UNMATCHED"
    box = primary.bounding_box.model_copy(
        update={
            "is_match": matched,
            "label": "RECORD MATCHED" if matched else "Unknown Person",
        }
    )

    return RecognizeFaceResponse(
        face_detected=True,
        face_count=1,
        match_status=status,
        is_match=matched,
        similarity_score=round(similarity, 4),
        threshold_used=eff_threshold,
        bounding_box=box,
        bounding_boxes=[box],
        image_quality=quality,
        image_width=img_w,
        image_height=img_h,
        processing_time_ms=elapsed_ms(),
        model_name=engine.model_name,
        recognition_message=(
            "Record matched." if matched else "Record unmatched. Unknown person."
        ),
    )
