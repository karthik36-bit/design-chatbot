"""Structured logging configuration for DesignAI Studio backend."""

import logging
import sys


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure root logger with consistent formatting."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        handlers=[logging.StreamHandler(sys.stdout)],
        force=True,
    )
    return logging.getLogger("designai")


logger = configure_logging()
