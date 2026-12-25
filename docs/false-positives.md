# False-Positive Suppression Guide

JSLeak Hunter distinguishes harmless public identifiers from potentially sensitive credentials using prefix rules, key-name context, and Shannon entropy checks.

## Automatically Suppressed Examples

| Identifier Type | Example | Reason |
| --- | --- | --- |
| Google Analytics / GTM | `G-9XYZ1234AB`, `GTM-ABC123` | Public telemetry measurement ID |
| Stripe Publishable Key | `pk_test_51N9xYzExamplePublicKey000000000000` | Designed for client-side use (`pk_*`) |
| Standard UUID | `550e8400-e29b-41d4-a716-446655440000` | Non-secret tenant/entity identifier |
| Bundle / Build Hash | `buildHash: "a3f8c2d1e9b04712a3f8c2d1e9b04712"` | Non-sensitive build metadata key |

See [`examples/fixtures/public-keys.js`](../examples/fixtures/public-keys.js) for the test fixture.
