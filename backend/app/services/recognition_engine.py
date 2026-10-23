"""
Singleton wrapper for MementoRecognitionEngine.

Initializes InsightFace once per process and reuses the instance for
every API request.  Initialization is deferred until the first call so
that backend startup is not blocked when the model is absent.
"""

from __future__ import annotations

import logging
import threading
from pathlib import Path

logger = logging.getLogger(__name__)

_lock = threading.Lock()
_engine = None


def get_engine():
    """Return the shared MementoRecognitionEngine, initializing it on first call."""
    global _engine

    if _engine is not None:
        return _engine

    with _lock:
        if _engine is not None:
            return _engine

        try:
            from app.services.memento_recognition import MementoRecognitionEngine, UPLOADS_DIR

            # Ensure upload directory exists on first use.
            UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

            logger.info("Initializing MementoRecognitionEngine (buffalo_l) …")
            _engine = MementoRecognitionEngine()
            logger.info("MementoRecognitionEngine ready.")
        except Exception as exc:
            logger.error("Failed to initialize MementoRecognitionEngine: %s", exc)
            raise RuntimeError(
                f"Face recognition engine unavailable: {exc}"
            ) from exc

    return _engine
