// Synthetic secret exposure fixtures (100% synthetic, non-live test values)
export const DEMO_SECRETS = {
  // Synthetic AWS-style key format for detector testing
  awsAccessKeyId: "AKIAIOSFODNN7EXAMPLE",
  // Synthetic Stripe secret-style prefix for detector testing
  stripeSecretKey: "sk_test_51TestSyntheticKeyValue9876543210abc",
  // Synthetic GitHub PAT-style prefix for detector testing
  githubToken: "ghp_SyntheticTestTokenValue1234567890abcd",
  // High-entropy assignment with sensitive key name
  internalWebhookSecret: "whsec_9fK2mP8qR4vW7xZ1nB5cL3jH6tY0dA2e",
};

export const AUTH_HEADER = "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SyntheticSig";
