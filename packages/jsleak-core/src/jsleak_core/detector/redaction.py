"""Entropy calculation and strict secret redaction utilities."""

from __future__ import annotations

import math
from collections import Counter


def shannon_entropy(value: str) -> float:
    """Compute Shannon entropy (bits per character) of a string."""
    if not value:
        return 0.0
    length = len(value)
    counts = Counter(value)
    entropy = 0.0
    for count in counts.values():
        prob = count / length
        entropy -= prob * math.log2(prob)
    return round(entropy, 3)


def redact_secret(raw: str, prefix: str = "") -> str:
    """Return a strictly masked representation of a secret value.

    Retains only non-sensitive prefix metadata and at most the last 4 characters
    when the secret is long enough, never exposing the full secret body.
    """
    if not raw:
        return "****"

    if prefix and raw.startswith(prefix):
        remainder = raw[len(prefix) :]
        if len(remainder) >= 12:
            return f"{prefix}****{remainder[-4:]}"
        return f"{prefix}****"

    if len(raw) >= 16:
        return f"{raw[:4]}****{raw[-4:]}"
    if len(raw) >= 8:
        return f"{raw[:2]}****"
    return "****"


def redact_context(line: str, raw: str, redacted: str, max_len: int = 200) -> str:
    """Replace raw secret occurrences in a source line with its redacted form."""
    masked = line.replace(raw, redacted).strip()
    if len(masked) > max_len:
        return f"{masked[: max_len - 3]}..."
    return masked
