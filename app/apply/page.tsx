import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { isTestSite, testSiteNotice } from "@/lib/test-site";
import { ApplyForm } from "./apply-form";

export default function ApplyPage() {
  return (
    <main>
      <h1>Join BEST Alumni Network</h1>
      <p className="muted">
        One form, a few minutes. There is no payment on this form: an admin
        reviews your application first, and you pay the €10 yearly fee once it
        is accepted.
      </p>
      <Suspense fallback={null}>
        <TestSiteNotice />
      </Suspense>
      <ApplyForm />
      <p>
        Already a member? <Link href="/sign-in">Sign in</Link>
      </p>
    </main>
  );
}

// The setting is read when the page is asked for, not when it is built.
async function TestSiteNotice() {
  await connection();
  return isTestSite() ? <p className="error">{testSiteNotice}</p> : null;
}
