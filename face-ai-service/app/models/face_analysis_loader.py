import logging
from pathlib import Path
from typing import Optional
import onnxruntime as ort
from insightface.app import FaceAnalysis

from app.config import Settings

logger = logging.getLogger(__name__)


class FaceAnalysisEngine:
    """Manages a single preloaded InsightFace FaceAnalysis pipeline."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._app: Optional[FaceAnalysis] = None
        self._providers: list[str] = []
        self._model_identifier: str = f"insightface:{settings.insightface_model_name}:arcface_r50"
        self._embedding_dim: int = 512

    @property
    def is_loaded(self) -> bool:
        return self._app is not None

    @property
    def model_name(self) -> str:
        return self._model_identifier

    @property
    def execution_providers(self) -> list[str]:
        return list(self._providers)

    @property
    def embedding_dimension(self) -> int:
        return self._embedding_dim

    def load(self) -> None:
        if self._app is not None:
            return

        model_root = Path(self._settings.insightface_root)
        model_root.mkdir(parents=True, exist_ok=True)

        available_providers = ort.get_available_providers()
        if self._settings.use_gpu and "CUDAExecutionProvider" in available_providers:
            self._providers = ["CUDAExecutionProvider", "CPUExecutionProvider"]
            ctx_id = 0
        else:
            self._providers = ["CPUExecutionProvider"]
            ctx_id = -1

        logger.info(
            "Loading InsightFace model '%s' from '%s' with providers %s",
            self._settings.insightface_model_name,
            model_root,
            self._providers,
        )

        app = FaceAnalysis(
            name=self._settings.insightface_model_name,
            root=str(model_root),
            providers=self._providers,
            allowed_modules=["detection", "recognition"],
        )
        app.prepare(
            ctx_id=ctx_id,
            det_thresh=self._settings.det_thresh,
            det_size=(self._settings.det_size_width, self._settings.det_size_height),
        )

        # Inspect recognition model output dimension if available
        rec_model = app.models.get("recognition")
        if rec_model is not None and hasattr(rec_model, "output_shape"):
            shape = rec_model.output_shape
            if shape and isinstance(shape[-1], int) and shape[-1] > 0:
                self._embedding_dim = int(shape[-1])

        self._app = app
        logger.info(
            "InsightFace model '%s' loaded successfully (embedding_dim=%d).",
            self._model_identifier,
            self._embedding_dim,
        )

    def get_app(self) -> FaceAnalysis:
        if self._app is None:
            raise RuntimeError("FaceAnalysis model is not loaded. Call load() at startup.")
        return self._app
