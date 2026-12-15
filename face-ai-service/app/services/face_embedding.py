import json
import numpy as np


def normalize_embedding(embedding: np.ndarray | list[float]) -> np.ndarray:
    """Convert embedding to float32 and L2-normalize it."""
    vec = np.asarray(embedding, dtype=np.float32).reshape(-1)
    if vec.size == 0:
        raise ValueError("Embedding vector cannot be empty.")

    norm = float(np.linalg.norm(vec))
    if norm <= 1e-12 or not np.isfinite(norm):
        raise ValueError("Embedding vector has zero or invalid norm.")

    return vec / norm


def parse_registered_embedding(raw_embedding: str, expected_dim: int = 512) -> np.ndarray:
    """Parse a JSON float array string representing the registered face embedding."""
    try:
        parsed = json.loads(raw_embedding)
    except json.JSONDecodeError as exc:
        raise ValueError("registered_embedding must be a valid JSON array of floats.") from exc

    if not isinstance(parsed, list) or not parsed:
        raise ValueError("registered_embedding must be a non-empty JSON array of numbers.")

    vec = normalize_embedding(parsed)
    if expected_dim > 0 and vec.size != expected_dim:
        raise ValueError(
            f"Embedding dimension mismatch: expected {expected_dim}, got {vec.size}."
        )
    return vec
