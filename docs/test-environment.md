# Test environment

How R57 ([PRD.md](PRD.md)) is set up on Google Cloud Run: a copy of the platform where every change merged to `main` can be tried before it reaches the live one ([ADR-033](ADR.md#adr-033-the-test-environment-is-a-second-copy-on-free-plans)). It holds synthetic people only, with one exception on the demo for now. **Not set up on Google yet:** until BAN's Google Cloud billing is settled, the demo stands in for it ([below](#first-on-the-demo)). No keys and no personal addresses belong in this file.

## How it works

`.github/workflows/deploy-test.yml` runs after every merge to `main`. It builds the image of the [Dockerfile](../Dockerfile), stores it in BAN's Google Cloud and puts it on the Cloud Run service `ban-test`. It is skipped until its two repository variables are set (step 8).

- **No Google key exists in GitHub.** Google trusts this one workflow, on the `main` branch of this repository, directly (workload identity).
- **The image holds none of our settings or keys.** They sit on the service and in Secret Manager, so the image tried here can later go live unchanged. If one is missing the new version doesn't start, its log names what is missing, and the old version stays up. Next.js puts keys of its own in each build, so the image store stays private.
- **Only the team's test addresses can apply and get email.** They are in the setting `TEST_SITE_EMAILS`, never in this repo. They belong to a mailbox used only for tests, not to a tester (on the demo there is an [exception](#first-on-the-demo) until its clean-up): testers use its `+` variants and made-up names, so the database holds no real person. Reserved domains such as example.com can apply too, for synthetic people, and never get email. The application form says it is a test site, and search engines are told not to list it. An admin can't add a member with another address either.
- **Region:** Belgium (`europe-west1`), because Google's free domain mapping is not offered in Frankfurt.
- **Migrations are still pushed by hand**, right after the merge ([deploy.md](deploy.md), "From then on").

## First, on the demo

The [demo](deploy.md) already gets every merge to `main`, has its own address and database, and takes only Stripe test payments, so it can stand in for the test environment for free. What it can't try is the hosting on Google itself: the container, its deploy and BAN's own address. Vercel's free plan is for non-commercial use, so it never becomes the live site.

It is done by someone with access to the demo's Vercel, Supabase and Stripe, in two rounds.

**Before testing starts:**

1. Set `TEST_SITE_EMAILS` in Vercel, in Production, to the listed addresses with commas, and redeploy. A listed address also lets in its `+` variants, such as `name+pay@`. Vercel doesn't warn when it is missing, so open `/apply` on the demo and check that it says "This is a test site". From then on, an address outside the list gets no sign-in email.
2. In Vercel, delete the older production deployments. Each keeps its own address and the settings it was made with, so it would still take anyone's application.

The list holds the own addresses of a few members of the team (an exception, ADR-033). Ask each of them first. They use made-up names, phones and birthdays, and Stripe's test cards. If the database holds anyone from earlier who isn't in the list, also reset it now (point 5) and delete those people's customers in Stripe.

**The clean-up, after testing:** by 31 March 2027 at the latest, and always before go-live and before step 5 of the setup on Google. Tell the testers first, because nobody can use the demo meanwhile. The order matters: the door closes before the database is emptied, or real addresses can come back.

3. In BAN's Stripe account, set up a sandbox: `npm run stripe:setup` with its test key, then the webhook of [deploy.md](deploy.md), "Stripe".
4. In Vercel, in Production, set `TEST_SITE_EMAILS` to addresses of a mailbox used only for tests, and put in the new Stripe key and webhook secret. Redeploy, then delete the older production deployments: they still have the old list and keys.
5. From an up-to-date `main`, `npx supabase db reset --remote=<the demo's project ref>` empties the database and loads the synthetic seed again. Check the ref first: it can't be undone, and it removes the admins too.
6. Add the admins again with test addresses ([deploy.md](deploy.md), "Admins").
7. Delete the old sandbox in Andrei's Stripe account. Deleting only its customers isn't enough, because [paid invoices keep the email address](https://docs.stripe.com/privacy/deletion-requests). If it is the account's test mode and not a separate sandbox, check first how that can be cleared.
8. Empty the sent mail of the demo's mailbox, bin included: it holds the testers' addresses.

Checks 1 to 4 [below](#checks-before-it-counts-as-done) are run on the demo's address when testing starts, and again after the clean-up. Only the second time counts for R57.

## What it costs on Google

It is meant to stay within the free plans (ADR-032). Three things can still cost cents, on the card of BAN's billing account:

- **Time running:** the free tier covers about 66 hours a month. The service stops by itself when nobody uses it, and never runs more than one copy.
- **Data sent to visitors:** at most [$0.12 a GB](https://cloud.google.com/vpc/network-pricing). A visit to the sign-in and admin pages is about 0.6 MB, so 1,000 such visits cost about 7 cents.
- **Stored images:** 0.5 GB is free, and an image is about 0.1 GB. The clean-up rule of step 3 keeps the last three.

The [spend cap](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) of step 2 pauses the service for the rest of the month when it is reached. It acts with a delay, so it can be passed by a little.

## Setting it up on Google, once

Done by an owner of the Google Cloud project, in [Cloud Shell](https://shell.cloud.google.com). Whoever sets the spend cap also needs to be an administrator of the billing account. Keys are pasted only where a step asks for them, never into a chat, a pull request or this file.

**1. Project and services (APIs).** First check whose card BAN's billing account charges. If it is someone's personal card, stop until BAN has settled that. Then use a project that holds only the platform, linked to that billing account.

```bash
export PROJECT=<project id> REGION=europe-west1
gcloud config set project $PROJECT
export NUMBER=$(gcloud projects describe $PROJECT --format 'value(projectNumber)')
gcloud services enable run.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com cloudresourcemanager.googleapis.com
```

**2. Spend cap, before anything runs.** In the console: Billing, Budgets & alerts, Create new budget, "Spend cap enforcement", this project, service Cloud Run, 5 a month. Then a second, normal budget of 1 a month for the whole project, which only sends an email. Google counts the cap at list price and does not say whether free use counts too: if it does, 5 is about where the free tier ends.

**3. A place for the images**, keeping the last three.

```bash
gcloud artifacts repositories create ban-platform --location $REGION \
  --repository-format docker --disable-vulnerability-scanning
cat > cleanup.json <<'EOF'
[
  { "name": "keep-last-three", "action": { "type": "Keep" }, "mostRecentVersions": { "keepCount": 3 } },
  { "name": "delete-the-rest", "action": { "type": "Delete" }, "condition": { "tagState": "any", "olderThan": "1d" } }
]
EOF
gcloud artifacts repositories set-cleanup-policies ban-platform \
  --location $REGION --policy cleanup.json --no-dry-run
```

**4. Two service accounts.** `ban-test-run` is what the site runs as; `ban-deploy` is what GitHub uses.

```bash
gcloud iam service-accounts create ban-test-run
gcloud iam service-accounts create ban-deploy
export RUN_AS=ban-test-run@$PROJECT.iam.gserviceaccount.com
export DEPLOY_AS=ban-deploy@$PROJECT.iam.gserviceaccount.com
```

**5. The four secrets.** First finish all of "First, on the demo", the clean-up included: from here on the new site uses the same database and Stripe sandbox. Each secret is made for the test site, so that it can be revoked without touching the demo:

- **Supabase:** a new secret key named `test_site` in the demo's project (Project settings, API keys).
- **Mail:** a new app password for the test mailbox. An app password opens the whole mailbox, so it must be one used only for tests.
- **Stripe:** the **same sandbox as the demo**, the one in BAN's account after the clean-up of "First, on the demo". It holds the price and the Customer Portal settings, and the customers that the shared database points to. With another sandbox, payments fail.

In that sandbox, add a webhook endpoint for `https://ban-test-<project number>.europe-west1.run.app/api/stripe/webhook` with the events listed in [deploy.md](deploy.md), "Stripe". Then run this and paste each value when asked; it is not shown. The Stripe key must start with `sk_test_`.

```bash
for name in supabase-secret-key stripe-secret-key stripe-webhook-secret smtp-password; do
  read -rsp "$name: " value; echo
  printf %s "$value" | gcloud secrets create test-$name \
    --replication-policy user-managed --locations $REGION --data-file=-
  gcloud secrets add-iam-policy-binding test-$name \
    --member serviceAccount:$RUN_AS --role roles/secretmanager.secretAccessor
done; unset value
```

**6. The service**, started with Google's sample page until the first deploy. Replace each `<...>` value, brackets included (in `EMAIL_FROM` keep the brackets). They are the demo's ([deploy.md](deploy.md), "Vercel"), except `NEXT_PUBLIC_SITE_URL`, already filled in. `TEST_SITE_EMAILS` must be the same list as the demo's, because both sites write to the same database: a listed address also lets in its `+` variants, such as `name+pay@`.

```bash
cat > settings.yaml <<EOF
NEXT_PUBLIC_SUPABASE_URL: "<API URL>"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "<publishable key>"
NEXT_PUBLIC_SITE_URL: "https://ban-test-$NUMBER.$REGION.run.app"
WHATSAPP_INVITE_URL: "https://example.com/ban-whatsapp-invite"
SEND_EMAILS: "true"
TEST_SITE_EMAILS: "<the test addresses, with commas>"
SMTP_HOST: "smtp.gmail.com"
SMTP_PORT: "587"
SMTP_USER: "<test mailbox>"
EMAIL_FROM: "BAN members (test) <TEST MAILBOX>"
EOF
gcloud run deploy ban-test --region $REGION \
  --image us-docker.pkg.dev/cloudrun/container/hello \
  --service-account $RUN_AS --no-invoker-iam-check \
  --min 0 --max 1 --cpu 1 --memory 512Mi --no-cpu-throttling \
  --env-vars-file settings.yaml \
  --set-secrets SUPABASE_SECRET_KEY=test-supabase-secret-key:1,STRIPE_SECRET_KEY=test-stripe-secret-key:1,STRIPE_WEBHOOK_SECRET=test-stripe-webhook-secret:1,SMTP_PASSWORD=test-smtp-password:1
```

`--no-cpu-throttling` matters: the app sends emails after it has answered, and without it they can be lost. `--no-invoker-iam-check` makes the site public, also where BAN's Workspace forbids sharing outside its domain.

**7. Protect `main`.** From the next step on, Google trusts what is on `main`. A repository admin adds a ruleset in GitHub first (Settings, Rules, Rulesets, New branch ruleset), active, for the default branch, with an empty bypass list: "Require a pull request before merging", "Require status checks to pass" with the check `Checks`, "Block force pushes" and "Restrict deletions".

**8. Trust this one workflow on `main`, and nothing else.** Other workflows can carry `main` as their branch too, even when a stranger's comment starts them, so the condition names the file. The numbers are GitHub's own ids of this repository and its organization; unlike names, they can't be taken over by someone else.

```bash
gcloud iam workload-identity-pools create github --location global
gcloud iam workload-identity-pools providers create-oidc ban-platform \
  --location global --workload-identity-pool github \
  --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping google.subject=assertion.sub,attribute.repository_id=assertion.repository_id \
  --attribute-condition "assertion.repository_id == '1484557522' && assertion.repository_owner_id == '67542336' && assertion.ref == 'refs/heads/main' && assertion.workflow_ref == 'bestalumninetwork/ban-platform/.github/workflows/deploy-test.yml@refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding $DEPLOY_AS --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/1484557522"
gcloud artifacts repositories add-iam-policy-binding ban-platform --location $REGION \
  --member serviceAccount:$DEPLOY_AS --role roles/artifactregistry.writer
gcloud run services add-iam-policy-binding ban-test --region $REGION \
  --member serviceAccount:$DEPLOY_AS --role roles/run.developer
gcloud iam service-accounts add-iam-policy-binding $RUN_AS \
  --member serviceAccount:$DEPLOY_AS --role roles/iam.serviceAccountUser
echo "GCP_PROJECT_ID=$PROJECT"
echo "GCP_WORKLOAD_PROVIDER=projects/$NUMBER/locations/global/workloadIdentityPools/github/providers/ban-platform"
```

Add the two printed lines in GitHub: Settings, Secrets and variables, Actions, **Variables**. They are not secret. Then start "Deploy to the test environment" by hand once, on `main`.

**9. Take over from the demo.** The test environment uses the demo's Supabase project (ADR-033), so anyone who can apply on the demo lands in the same database: that is why its clean-up comes before step 5. Once the checks below pass, disable the demo's webhook endpoint in the Stripe sandbox, so each payment is handled once. The keep-awake job (ADR-022) goes on as it is.

## Its own address

Until this is done, the free `run.app` address of step 6 works.

1. The person who will create the mapping proves that BAN owns the domain: `gcloud domains verify bestalumni.net` opens Google Search Console, which gives a `TXT` record for `bestalumni.net`. Whoever manages the DNS adds it.
2. The same person runs `gcloud beta run domain-mappings create --service ban-test --domain test-members.bestalumni.net --region europe-west1`. It prints the record to add: for a subdomain normally a `CNAME` named `test-members` to `ghs.googlehosted.com.`. Use what it prints.
3. If the domain has `CAA` records, they must allow `pki.goog` and `letsencrypt.org`.
4. The certificate takes about 15 minutes, at most 24 hours. Then set `NEXT_PUBLIC_SITE_URL` to the new address (`gcloud run services update ban-test --region europe-west1 --update-env-vars NEXT_PUBLIC_SITE_URL=https://test-members.bestalumni.net`) and change the address of the Stripe webhook endpoint.

Google calls this mapping [not ready for production](https://docs.cloud.google.com/run/docs/mapping-custom-domains), so the live platform needs another way (ADR-032).

## Checks before it counts as done

R57 is met when these pass; the results are written here. On the demo, checks 1 to 4 count, after its clean-up. When the site on Google starts, all five are run again there, because it is a new place with settings of its own.

1. A change merged to `main` shows on the test environment, and the deploy succeeded: on the demo the production deployment in Vercel, on Google the workflow.
2. The [manual cases](test-cases.md#manual-cases) MT-01 to MT-04 pass on its address: sign-in and outbox emails arrive, and the payment shows in the Stripe sandbox only.
3. An application from an address outside the list is refused, and the database holds the synthetic seed and the team's test addresses, and nobody else.
4. The limit on applications (ADR-029) counts visitors apart: two forms sent from two networks give two different `client_hash` values. Check it again on BAN's own address.
5. After a week, the billing report shows what it really costs.

## Afterwards

- **Go back a version:** `gcloud run services update-traffic ban-test --region europe-west1 --to-revisions <revision>=100`, with a name from `gcloud run revisions list`. Later deploys then get no visitors until `--to-latest` is run the same way.
- **Change a key:** `gcloud secrets versions add test-<name> --data-file=-`, then `gcloud run services update ban-test --region europe-west1 --update-secrets <VARIABLE>=test-<name>:<new version>`, then destroy the old version (six versions are free).
- **Switch it off:** delete the variable `GCP_WORKLOAD_PROVIDER` in GitHub to stop deploys, and the service in Cloud Run to take the site down.
