import json
import cv2
import insightface.data as insightface_data
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app


def _encode_jpeg(image_bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".jpg", image_bgr, [cv2.IMWRITE_JPEG_QUALITY, 95])
    assert ok
    return buf.tobytes()


def _crop_with_margin(image_bgr: np.ndarray, bbox: dict, margin: int = 70) -> np.ndarray:
    h, w = image_bgr.shape[:2]
    x1 = max(0, bbox["x"] - margin)
    y1 = max(0, bbox["y"] - margin)
    x2 = min(w, bbox["x"] + bbox["width"] + margin)
    y2 = min(h, bbox["y"] + bbox["height"] + margin)
    return image_bgr[y1:y2, x1:x2]


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def sample_crops(client: TestClient):
    """Extract two distinct single-person face crops from InsightFace's bundled sample image."""
    from app.main import engine
    from app.services.face_detector import detect_faces_with_embeddings

    multi = insightface_data.get_image("t1")
    assert multi is not None
    faces = detect_faces_with_embeddings(engine, multi)
    assert len(faces) >= 2

    box0 = faces[0].bounding_box.model_dump()
    box1 = faces[1].bounding_box.model_dump()
    crop0 = _crop_with_margin(multi, box0, margin=55)
    crop1 = _crop_with_margin(multi, box1, margin=55)
    return multi, crop0, crop1


def test_health_endpoint(client: TestClient):
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["model_loaded"] is True
    assert data["embedding_dimension"] == 512


def test_register_and_recognize_end_to_end(client: TestClient, sample_crops):
    multi, person_a, person_b = sample_crops

    # 1. Multiple faces rejected during single-person registration
    resp_multi_reg = client.post(
        "/api/face/register",
        files={"image": ("multi.jpg", _encode_jpeg(multi), "image/jpeg")},
    )
    assert resp_multi_reg.status_code == 200
    assert resp_multi_reg.json()["success"] is False
    assert resp_multi_reg.json()["face_count"] > 1

    # 2. Register person A
    resp_reg = client.post(
        "/api/face/register",
        files={"image": ("person_a.jpg", _encode_jpeg(person_a), "image/jpeg")},
    )
    assert resp_reg.status_code == 200
    reg_data = resp_reg.json()
    assert reg_data["success"] is True
    assert reg_data["face_count"] == 1
    assert len(reg_data["face_embedding"]) == 512
    emb_json = json.dumps(reg_data["face_embedding"])

    # 3. Genuine match with altered lighting (darker)
    dimmed_a = np.clip(person_a.astype(np.float32) * 0.65, 0, 255).astype(np.uint8)
    resp_match = client.post(
        "/api/face/recognize",
        files={"image": ("dimmed_a.jpg", _encode_jpeg(dimmed_a), "image/jpeg")},
        data={"registered_embedding": emb_json, "threshold": "0.45"},
    )
    assert resp_match.status_code == 200
    match_data = resp_match.json()
    assert match_data["match_status"] == "RECORD_MATCHED"
    assert match_data["is_match"] is True
    assert match_data["similarity_score"] >= 0.45

    # 4. Impostor (person B) -> RECORD_UNMATCHED
    resp_impostor = client.post(
        "/api/face/recognize",
        files={"image": ("person_b.jpg", _encode_jpeg(person_b), "image/jpeg")},
        data={"registered_embedding": emb_json, "threshold": "0.45"},
    )
    assert resp_impostor.status_code == 200
    imp_data = resp_impostor.json()
    assert imp_data["match_status"] == "RECORD_UNMATCHED"
    assert imp_data["is_match"] is False
    assert imp_data["similarity_score"] < 0.45

    # 5. Multiple faces during recognition -> never matched
    resp_multi_rec = client.post(
        "/api/face/recognize",
        files={"image": ("multi.jpg", _encode_jpeg(multi), "image/jpeg")},
        data={"registered_embedding": emb_json, "threshold": "0.45"},
    )
    assert resp_multi_rec.status_code == 200
    multi_rec_data = resp_multi_rec.json()
    assert multi_rec_data["match_status"] == "MULTIPLE_FACES_DETECTED"
    assert multi_rec_data["is_match"] is False

    # 6. No face -> NO_FACE_DETECTED
    blank = np.full((320, 320, 3), 128, dtype=np.uint8)
    resp_blank = client.post(
        "/api/face/recognize",
        files={"image": ("blank.jpg", _encode_jpeg(blank), "image/jpeg")},
        data={"registered_embedding": emb_json},
    )
    assert resp_blank.status_code == 200
    assert resp_blank.json()["match_status"] == "NO_FACE_DETECTED"
    assert resp_blank.json()["face_detected"] is False

    # 7. Blurry face -> LOW_IMAGE_QUALITY
    blurry_a = cv2.GaussianBlur(person_a, (31, 31), 10.0)
    resp_blur = client.post(
        "/api/face/recognize",
        files={"image": ("blurry.jpg", _encode_jpeg(blurry_a), "image/jpeg")},
        data={"registered_embedding": emb_json, "blur_threshold": "45.0"},
    )
    assert resp_blur.status_code == 200
    blur_data = resp_blur.json()
    assert blur_data["match_status"] in ("LOW_IMAGE_QUALITY", "NO_FACE_DETECTED")
    assert blur_data["is_match"] is False
