import numpy as np
import pytest

from app.services.face_embedding import normalize_embedding, parse_registered_embedding
from app.services.face_matcher import compute_cosine_similarity, is_similarity_match
from app.services.image_quality import assess_face_quality


def test_normalize_embedding_unit_norm():
    vec = normalize_embedding([3.0, 4.0, 0.0])
    assert pytest.approx(float(np.linalg.norm(vec)), rel=1e-5) == 1.0
    assert pytest.approx(float(vec[0]), rel=1e-5) == 0.6
    assert pytest.approx(float(vec[1]), rel=1e-5) == 0.8


def test_normalize_embedding_rejects_zero_vector():
    with pytest.raises(ValueError):
        normalize_embedding([0.0, 0.0, 0.0])


def test_parse_registered_embedding_validates_dimension():
    with pytest.raises(ValueError):
        parse_registered_embedding("[0.1, 0.2]", expected_dim=512)


def test_cosine_similarity_and_threshold():
    a = np.array([1.0, 0.0, 0.0], dtype=np.float32)
    b = np.array([0.0, 1.0, 0.0], dtype=np.float32)
    c = np.array([-1.0, 0.0, 0.0], dtype=np.float32)

    assert pytest.approx(compute_cosine_similarity(a, a), abs=1e-6) == 1.0
    assert pytest.approx(compute_cosine_similarity(a, b), abs=1e-6) == 0.0
    assert pytest.approx(compute_cosine_similarity(a, c), abs=1e-6) == -1.0

    assert is_similarity_match(0.55, 0.45) is True
    assert is_similarity_match(0.45, 0.45) is True
    assert is_similarity_match(0.449, 0.45) is False


def test_image_quality_rejects_blurry_small_and_dark():
    # Too small
    img = np.full((300, 300, 3), 128, dtype=np.uint8)
    q_small = assess_face_quality(img, (50, 50, 90, 90), det_score=0.9, min_face_size=80)
    assert q_small.is_acceptable is False
    assert any("too small" in r.lower() for r in q_small.reasons)

    # Too dark
    dark = np.full((300, 300, 3), 10, dtype=np.uint8)
    q_dark = assess_face_quality(dark, (50, 50, 200, 200), det_score=0.9, min_face_size=80)
    assert q_dark.is_acceptable is False
    assert any("dark" in r.lower() for r in q_dark.reasons)

    # Smooth / blurry (zero edges)
    smooth = np.full((300, 300, 3), 120, dtype=np.uint8)
    q_blur = assess_face_quality(smooth, (50, 50, 200, 200), det_score=0.9, min_face_size=80, blur_threshold=45.0)
    assert q_blur.is_acceptable is False
    assert any("blurry" in r.lower() for r in q_blur.reasons)
