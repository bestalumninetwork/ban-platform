// The settings the site can't work without (docs/test-environment.md). The
// container checks them when it starts (instrumentation.ts), so Cloud Run
// keeps the old version instead of serving one that can't sign anyone in or
// take a payment. The names are in .env.example.
const requiredSettings = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "SMTP_HOST",
  "SMTP_PORT",
  "EMAIL_FROM",
  // A list of addresses, or "live" (test-site.ts).
  "TEST_SITE_EMAILS",
] as const;

// Names only: a value must never reach the log.
export function missingSettings(env: Record<string, string | undefined>): string[] {
  // The local mail catcher (Mailpit) has no login. A real server needs one.
  const localMail = ["127.0.0.1", "localhost"].includes(env.SMTP_HOST?.trim() ?? "");
  const names = localMail ? requiredSettings : [...requiredSettings, "SMTP_USER", "SMTP_PASSWORD"];
  return names.filter((name) => !env[name]?.trim());
}
