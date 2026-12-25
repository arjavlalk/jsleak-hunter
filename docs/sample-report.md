# Sample Redacted Report

Running `jsleak scan examples/fixtures --json-out scan.json --html-out scan.html` produces a strictly redacted report. Raw secret bodies are always masked before serialization:

```json
{
  "rule_id": "stripe-secret-key",
  "title": "Stripe Secret / Restricted Key",
  "category": "likely-sensitive",
  "confidence": "high",
  "source_file": "leaks-synthetic.js",
  "line": 6,
  "redacted_match": "sk_live_****0abc",
  "redacted_context": "stripeSecretKey: \"sk_live_****0abc\",",
  "prefix": "sk_live_",
  "secret_length": 40,
  "entropy": 4.65
}
```

All HTML reports escape dynamic fields with `html.escape(..., quote=True)` to prevent stored XSS.
