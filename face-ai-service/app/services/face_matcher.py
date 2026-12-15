import numpy as np

from app.services.face_embedding import normalize_embedding


def compute_cosine_similarity(embedding_a: np.ndarray, embedding_b: np.ndarray) -> float:
    """Compute cosine similarity between two facial embeddings in [-1.0, 1.0]."""
    vec_a = normalize_embedding(embedding_a)
    vec_b = normalize_embedding(embedding_b)
    if vec_a.shape != vec_b.shape:
        raise ValueError(
            f"Cannot compare embeddings of different dimensions: {vec_a.shape} vs {vec_b.shape}."
        )

    score = float(np.dot(vec_a, vec_b))
    return float(np.clip(score, -1.0, 1.0))


def is_similarity_match(similarity_score: float, threshold: float) -> bool:
    """Return True when cosine similarity meets or exceeds the configured threshold."""
    return similarity_score >= threshold
