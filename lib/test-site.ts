import { isUndeliverable } from "./outbox-send";

// R57: the test environment is public, but holds nobody except synthetic
// people and the team's test addresses. TEST_SITE_EMAILS lists those
// addresses, separated by commas. The live site sets it to "live", so the
// container can insist on an answer (required-settings.ts): a test site must
// never open to everyone because someone forgot the list.

type Env = Record<string, string | undefined>;

export const testSiteNotice =
  "This is a test site. Don't enter real personal details: applications here don't reach the board.";

export const testSiteEmailError =
  "This is a test site: only the team's test addresses can be used here.";

// Null when this is not a test site. A list without one usable address is
// still a test site, where nobody is let in.
function testAddresses(env: Env): string[] | null {
  const value = env.TEST_SITE_EMAILS?.trim().toLowerCase();
  if (!value || value === "live") {
    return null;
  }
  return value
    .split(",")
    .map((address) => address.trim())
    .filter((address) => address.includes("@"));
}

export function isTestSite(env: Env = process.env): boolean {
  return testAddresses(env) !== null;
}

// A listed name@host also lets in name+anything@host, since each test case
// needs a new address. Only plain characters after the plus: a comma there
// would add a second recipient. Reserved domains belong to synthetic people.
export function mayUseAddress(address: string, env: Env = process.env): boolean {
  const allowed = testAddresses(env);
  if (allowed === null) {
    return true;
  }
  const typed = address.trim().toLowerCase();
  if (/[\s,;<>"]/.test(typed)) {
    return false;
  }
  if (isUndeliverable(typed)) {
    return true;
  }
  return allowed.includes(typed) || allowed.includes(typed.replace(/\+[a-z0-9._-]+@/, "@"));
}
