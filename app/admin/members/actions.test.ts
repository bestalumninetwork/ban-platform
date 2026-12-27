import { redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addMemberAction } from "./actions";

const { addMember } = vi.hoisted(() => ({ addMember: vi.fn(async () => "person-1") }));

class Redirected extends Error {}

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Redirected();
  }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/outbox-mailer", () => ({ sendPendingOutbox: vi.fn() }));
vi.mock("@/lib/require-admin", () => ({ requireAdminPage: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ createStripe: vi.fn(), subscriptionClient: vi.fn() }));
vi.mock("@/lib/supabase-server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/admin-membership", async () => ({
  ...(await vi.importActual<typeof import("@/lib/admin-membership")>("@/lib/admin-membership")),
  addMember,
}));

function memberForm(email: string): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    firstName: "Synthetic",
    surname: "Member",
    email,
    bestAlumnus: "yes",
    endsAt: "2027-12-31",
    note: "Synthetic note",
    consent: "yes",
  })) {
    form.set(name, value);
  }
  return form;
}

// R57.
describe("addMemberAction on the test site", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("refuses an address outside the list and saves nothing", async () => {
    vi.stubEnv("TEST_SITE_EMAILS", "tester@gmail.com");
    await expect(addMemberAction(memberForm("someone@gmail.com"))).rejects.toBeInstanceOf(Redirected);
    expect(redirect).toHaveBeenCalledWith("/admin/members/new?error=test_site");
    expect(addMember).not.toHaveBeenCalled();
  });

  it("adds a listed address", async () => {
    vi.stubEnv("TEST_SITE_EMAILS", "tester@gmail.com");
    await expect(addMemberAction(memberForm("tester+new@gmail.com"))).rejects.toBeInstanceOf(Redirected);
    expect(addMember).toHaveBeenCalledTimes(1);
  });
});
