from dataclasses import dataclass
import cv2
import numpy as np

from app.models.face_analysis_loader import FaceAnalysisEngine
from app.schemas.recognition_schema import BoundingBoxDto


@dataclass
class DetectedFace:
    bbox_xyxy: tuple[int, int, int, int]
    det_score: float
    normed_embedding: np.ndarray
    bounding_box: BoundingBoxDto


def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
    """Decode raw uploaded image bytes into an OpenCV BGR ndarray."""
    if not image_bytes:
        raise ValueError("Uploaded image is empty.")

    np_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    image_bgr = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
    if image_bgr is None or image_bgr.size == 0:
        raise ValueError("Unable to decode image. Supported formats: JPEG, PNG, BMP, WEBP.")
    return image_bgr


def detect_faces_with_embeddings(
    engine: FaceAnalysisEngine,
    image_bgr: np.ndarray,
) -> list[DetectedFace]:
    """Run InsightFace detection and ArcFace embedding extraction on a BGR image."""
    app = engine.get_app()
    raw_faces = app.get(image_bgr)

    detected: list[DetectedFace] = []
    img_h, img_w = image_bgr.shape[:2]

    for face in raw_faces:
        bbox = face.bbox.astype(int)
        x1 = max(0, int(bbox[0]))
        y1 = max(0, int(bbox[1]))
        x2 = min(img_w, int(bbox[2]))
        y2 = min(img_h, int(bbox[3]))

        width = max(0, x2 - x1)
        height = max(0, y2 - y1)
        det_score = float(getattr(face, "det_score", 0.0))

        embedding = getattr(face, "normed_embedding", None)
        if embedding is None:
            raw_emb = getattr(face, "embedding", None)
            if raw_emb is None:
                continue
            norm = np.linalg.norm(raw_emb)
            if norm == 0:
                continue
            embedding = raw_emb / norm

        detected.append(
            DetectedFace(
                bbox_xyxy=(x1, y1, x2, y2),
                det_score=det_score,
                normed_embedding=np.asarray(embedding, dtype=np.float32),
                bounding_box=BoundingBoxDto(
                    x=x1,
                    y=y1,
                    width=width,
                    height=height,
                    confidence=round(det_score, 4),
                ),
            )
        )

    # Sort largest face first so primary subject is deterministic
    detected.sort(key=lambda f: f.bounding_box.width * f.bounding_box.height, reverse=True)
    return detected
