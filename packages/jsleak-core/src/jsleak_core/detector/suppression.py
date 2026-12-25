"""False-positive suppression for harmless public identifiers."""

from __future__ import annotations

import re

_GA_ID_RE = re.compile(r"^(?:G|GT|AW|DC)-[A-Z0-9]{6,14}$")
_UA_ID_RE = re.compile(r"^UA-\d{4,10}-\d{1,4}$")
_GTM_ID_RE = re.compile(r"^GTM-[A-Z0-9]{5,10}$")
_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)
_HEX_HASH_RE = re.compile(r"^[0-9a-f]{32,64}$", re.IGNORECASE)
_STRIPE_PUBLIC_RE = re.compile(r"^pk_(?:live|test)_[0-9a-zA-Z]{16,}$")

_BENIGN_KEY_NAMES = frozenset(
    {
        "buildhash",
        "chunkhash",
        "contenthash",
        "commithash",
        "gameasurementid",
        "measurementid",
        "publishablekey",
        "stripepublishablekey",
        "publickey",
        "tenantid",
        "tenantuuid",
        "uuid",
        "integrity",
        "sri",
        "etag",
        "version",
        "release",
    }
)


def check_suppression(value: str, key_name: str = "") -> str | None:
    """Return a suppression reason if the candidate is a harmless public identifier."""
    normalized_key = re.sub(r"[^a-z0-9]", "", key_name.lower())

    if _STRIPE_PUBLIC_RE.match(value):
        return "Public Stripe publishable key (pk_*)"
    if _GA_ID_RE.match(value) or _UA_ID_RE.match(value) or _GTM_ID_RE.match(value):
        return "Public Google Analytics / Tag Manager ID"
    if _UUID_RE.match(value):
        return "Standard UUID identifier"
    if _HEX_HASH_RE.match(value) and normalized_key in _BENIGN_KEY_NAMES:
        return "Build/bundle hex hash"
    if normalized_key in _BENIGN_KEY_NAMES and not value.startswith(("sk_", "ghp_", "AKIA")):
        return f"Non-sensitive public configuration key ({key_name})"

    return None
