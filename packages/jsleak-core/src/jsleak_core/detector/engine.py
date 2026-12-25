"""Secret detection engine combining pattern rules, context checks, and entropy."""

from __future__ import annotations

import re
from dataclasses import dataclass

from jsleak_core.detector.redaction import redact_context, redact_secret, shannon_entropy
from jsleak_core.detector.suppression import check_suppression
from jsleak_core.models import Category, Confidence, Finding


@dataclass(frozen=True, slots=True)
class SecretRule:
    """Definition of a pattern-based secret detector."""

    rule_id: str
    title: str
    pattern: re.Pattern[str]
    category: Category
    confidence: Confidence
    prefix_group: int | None = None
    fixed_prefix: str = ""
    min_entropy: float = 0.0
    remediation: str = (
        "Remove the credential from client-side JavaScript, rotate it immediately, "
        "and move privileged operations behind a backend API."
    )


SECRET_RULES: tuple[SecretRule, ...] = (
    SecretRule(
        rule_id="aws-access-key-id",
        title="AWS Access Key ID",
        pattern=re.compile(r"\b(AKIA[0-9A-Z]{16})\b"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        fixed_prefix="AKIA",
        min_entropy=2.8,
    ),
    SecretRule(
        rule_id="stripe-secret-key",
        title="Stripe Secret / Restricted Key",
        pattern=re.compile(r"\b((?:sk|rk)_(?:live|test)_[0-9a-zA-Z]{16,})\b"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        min_entropy=3.0,
    ),
    SecretRule(
        rule_id="stripe-webhook-secret",
        title="Stripe Webhook Signing Secret",
        pattern=re.compile(r"\b(whsec_[0-9a-zA-Z]{16,})\b"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        min_entropy=3.0,
    ),
    SecretRule(
        rule_id="github-token",
        title="GitHub Personal Access / Fine-Grained Token",
        pattern=re.compile(r"\b(gh[pousr]_[A-Za-z0-9_]{20,})\b"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        min_entropy=3.2,
    ),
    SecretRule(
        rule_id="slack-token",
        title="Slack API Token",
        pattern=re.compile(r"\b(xox[baprs]-[0-9A-Za-z-]{12,})\b"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        min_entropy=3.0,
    ),
    SecretRule(
        rule_id="google-api-key",
        title="Google Cloud / Maps API Key",
        pattern=re.compile(r"\b(AIza[0-9A-Za-z_-]{35})\b"),
        category=Category.REVIEW_NEEDED,
        confidence=Confidence.MEDIUM,
        fixed_prefix="AIza",
        min_entropy=3.0,
        remediation=(
            "Verify whether this Google API key is restricted by HTTP referrer and API scope; "
            "if unrestricted or server-only, rotate and proxy via backend."
        ),
    ),
    SecretRule(
        rule_id="bearer-jwt-literal",
        title="Hardcoded Bearer JWT Token",
        pattern=re.compile(
            r"\bBearer\s+(eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,})\b"
        ),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        fixed_prefix="eyJ",
        min_entropy=3.4,
    ),
    SecretRule(
        rule_id="private-key-pem",
        title="Embedded Private Key Material",
        pattern=re.compile(r"(-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)"),
        category=Category.LIKELY_SENSITIVE,
        confidence=Confidence.HIGH,
        fixed_prefix="-----BEGIN ",
    ),
)

_GENERIC_ASSIGNMENT_RE = re.compile(
    r"""(?i)\b([a-z0-9_]*(?:secret|token|apikey|api_key|password|passwd|private_key|auth_key|client_secret)[a-z0-9_]*)\s*[:=]\s*["'`]([^"'`\s]{16,128})["'`]"""
)


def _infer_prefix(raw: str, rule: SecretRule) -> str:
    if rule.fixed_prefix:
        return rule.fixed_prefix
    if "_" in raw:
        head = raw.split("_", 1)[0]
        if 2 <= len(head) <= 8:
            return f"{head}_"
    if "-" in raw:
        head = raw.split("-", 1)[0]
        if 2 <= len(head) <= 8:
            return f"{head}-"
    return ""


def detect_secrets(
    content: str,
    source_file: str,
    *,
    include_suppressed: bool = False,
) -> list[Finding]:
    """Scan JS content line-by-line for secrets with context-aware suppression and redaction."""
    findings: list[Finding] = []
    seen_spans: set[tuple[int, str]] = set()
    lines = content.splitlines()

    for line_no, line_text in enumerate(lines, start=1):
        # 1. Explicit high-signal rules
        for rule in SECRET_RULES:
            for match in rule.pattern.finditer(line_text):
                raw = match.group(1)
                entropy = shannon_entropy(raw)
                if entropy < rule.min_entropy:
                    continue

                span_key = (line_no, raw)
                if span_key in seen_spans:
                    continue
                seen_spans.add(span_key)

                suppression_reason = check_suppression(raw)
                if suppression_reason and not include_suppressed:
                    continue

                prefix = _infer_prefix(raw, rule)
                redacted = redact_secret(raw, prefix=prefix)
                findings.append(
                    Finding(
                        rule_id=rule.rule_id,
                        title=rule.title,
                        category=rule.category,
                        confidence=rule.confidence,
                        source_file=source_file,
                        line=line_no,
                        column=match.start(1) + 1,
                        redacted_match=redacted,
                        redacted_context=redact_context(line_text, raw, redacted),
                        prefix=prefix,
                        secret_length=len(raw),
                        entropy=entropy,
                        suppressed=suppression_reason is not None,
                        suppression_reason=suppression_reason,
                        remediation=rule.remediation,
                    )
                )

        # 2. Context-aware generic assignment detector
        for match in _GENERIC_ASSIGNMENT_RE.finditer(line_text):
            key_name = match.group(1)
            raw = match.group(2)
            span_key = (line_no, raw)
            if span_key in seen_spans:
                continue

            entropy = shannon_entropy(raw)
            if entropy < 3.3:
                continue

            suppression_reason = check_suppression(raw, key_name=key_name)
            if suppression_reason and not include_suppressed:
                continue

            seen_spans.add(span_key)
            redacted = redact_secret(raw)
            category = Category.LIKELY_SENSITIVE if entropy >= 4.0 else Category.REVIEW_NEEDED
            confidence = Confidence.MEDIUM if entropy >= 4.0 else Confidence.LOW
            findings.append(
                Finding(
                    rule_id="generic-sensitive-assignment",
                    title=f"High-Entropy Assignment to '{key_name}'",
                    category=category,
                    confidence=confidence,
                    source_file=source_file,
                    line=line_no,
                    column=match.start(2) + 1,
                    redacted_match=redacted,
                    redacted_context=redact_context(line_text, raw, redacted),
                    prefix="",
                    secret_length=len(raw),
                    entropy=entropy,
                    suppressed=suppression_reason is not None,
                    suppression_reason=suppression_reason,
                    remediation=(
                        "Verify whether this value is a credential. Never embed private tokens "
                        "or signing secrets in client-side JavaScript."
                    ),
                )
            )

    return findings
