import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestSignInLink, sendSignInMail } from "./sign-in";
import { isTestSite, mayUseAddress } from "./test-site";

const testSite = { TEST_SITE_EMAILS: " Tester@gmail.com, second@gmail.com ," };

// R57.
describe("test site addresses", () => {
  it("lets everyone in when this is not a test site", () => {
    for (const env of [{}, { TEST_SITE_EMAILS: "" }, { TEST_SITE_EMAILS: " Live " }]) {
      expect(isTestSite(env)).toBe(false);
      expect(mayUseAddress("someone@gmail.com", env)).toBe(true);
    }
  });

  it("lets in only the listed addresses and their + variants", () => {
    expect(isTestSite(testSite)).toBe(true);
    expect(mayUseAddress("tester@gmail.com", testSite)).toBe(true);
    expect(mayUseAddress(" TESTER+pay@gmail.com", testSite)).toBe(true);
    expect(mayUseAddress("someone@gmail.com", testSite)).toBe(false);
    expect(mayUseAddress("tester@gmail.com.evil.com", testSite)).toBe(false);
    expect(mayUseAddress("someone+tester@gmail.com", testSite)).toBe(false);
  });

  it("refuses an address that a mail server would read as two", () => {
    expect(mayUseAddress("tester+x,someone@gmail.com", testSite)).toBe(false);
    expect(mayUseAddress("tester+x;someone@gmail.com", testSite)).toBe(false);
    expect(mayUseAddress("someone@gmail.com,x@example.com", testSite)).toBe(false);
    expect(mayUseAddress("someone<someone@gmail.com>x@example.com", testSite)).toBe(false);
  });

  it("lets in synthetic people", () => {
    expect(mayUseAddress("synthetic.person.01@example.com", testSite)).toBe(true);
  });

  it("lets nobody else in when the list holds no address", () => {
    const env = { TEST_SITE_EMAILS: "liev" };
    expect(isTestSite(env)).toBe(true);
    expect(mayUseAddress("tester@gmail.com", env)).toBe(false);
  });
});

describe("sign-in emails on the test site", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("refuses an address outside the list before it reads the database", async () => {
    vi.stubEnv("TEST_SITE_EMAILS", "tester@gmail.com");
    const secret = { from: vi.fn(), rpc: vi.fn() };
    expect(
      await requestSignInLink(secret as unknown as SupabaseClient, "someone@gmail.com"),
    ).toEqual({ sent: false });
    expect(secret.from).not.toHaveBeenCalled();
    expect(secret.rpc).not.toHaveBeenCalled();
  });

  it("refuses an address outside the list before it connects", async () => {
    vi.stubEnv("TEST_SITE_EMAILS", "tester@gmail.com");
    vi.stubEnv("SMTP_HOST", "smtp.invalid");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("EMAIL_FROM", "BAN <ban@example.com>");
    await expect(
      sendSignInMail({ to: "someone@gmail.com", subject: "s", text: "t" }),
    ).rejects.toMatchObject({ detail: "not a test address" });
  });
});
