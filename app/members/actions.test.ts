import { redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addEmailAction } from "./actions";

const { requestAddEmail } = vi.hoisted(() => ({ requestAddEmail: vi.fn(async () => "sent") }));

class Redirected extends Error {}

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Redirected();
  }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/guard", () => ({
  requireStates: async () => ({ personId: "person-1", firstName: "Synthetic", state: "active" }),
}));
vi.mock("@/lib/add-email", () => ({ requestAddEmail }));
vi.mock("@/lib/stripe", () => ({ createStripe: vi.fn(), subscriptionClient: vi.fn() }));
vi.mock("@/lib/supabase-server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/supabase-secret", () => ({ createSecretClient: vi.fn() }));

async function add(address: string) {
  vi.stubEnv("TEST_SITE_EMAILS", "tester@gmail.com");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
  const form = new FormData();
  form.set("address", address);
  await expect(addEmailAction(form)).rejects.toBeInstanceOf(Redirected);
}

// R57.
describe("addEmailAction on the test site", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("refuses an address outside the list and saves nothing", async () => {
    await add("someone@gmail.com");
    expect(redirect).toHaveBeenCalledWith("/members/account/login?error=add_email_test_site");
    expect(requestAddEmail).not.toHaveBeenCalled();
  });

  it("takes a listed address", async () => {
    await add("tester+second@gmail.com");
    expect(requestAddEmail).toHaveBeenCalledTimes(1);
  });
});
