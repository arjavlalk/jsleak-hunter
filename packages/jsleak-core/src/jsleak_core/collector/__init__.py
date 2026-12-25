"""Collectors for local files and authorized remote targets."""

from jsleak_core.collector.local import CollectedFile, LocalCollectionResult, collect_local_files

__all__ = ["CollectedFile", "LocalCollectionResult", "collect_local_files"]
