import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { missingSettings } from "./required-settings";

const names = missingSettings({});
const complete = Object.fromEntries(names.map((name) => [name, "synthetic-value"]));

// R57.
describe("missingSettings", () => {
  it("finds nothing when every setting has a value", () => {
    expect(missingSettings(complete)).toEqual([]);
  });

  it("names each missing or empty setting, never a value", () => {
    for (const name of names) {
      expect(missingSettings({ ...complete, [name]: undefined })).toEqual([name]);
      expect(missingSettings({ ...complete, [name]: " " })).toEqual([name]);
    }
  });

  it("covers sign-in, payments and email", () => {
    expect(names).toEqual(
      expect.arrayContaining([
        "SUPABASE_SECRET_KEY",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
        "NEXT_PUBLIC_SITE_URL",
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        "SMTP_HOST",
      ]),
    );
  });

  it("asks only for names listed in .env.example", () => {
    const example = readFileSync(".env.example", "utf8");
    for (const name of names) {
      expect(example).toMatch(new RegExp(`^${name}=`, "m"));
    }
  });
});
