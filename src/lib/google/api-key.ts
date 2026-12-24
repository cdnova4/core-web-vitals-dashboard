export function getGoogleApiKey(): string {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) {
    throw new Error("GOOGLE_API_KEY is not set. Add it to .env.local (see .env.example).");
  }
  return key;
}
