// Next.js runs this once, before the server answers anything. Only the
// container (Dockerfile) asks for the check: a Vercel preview runs without
// settings on purpose (docs/deploy.md).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.CHECK_SETTINGS === "1") {
    const { missingSettings } = await import("./lib/required-settings");
    const missing = missingSettings(process.env);
    if (missing.length > 0) {
      console.error(`Not started. Missing settings: ${missing.join(", ")}`);
      process.exit(1);
    }
  }
}
