# Payout Rejected

A fictional staging newsroom for reviewing prop-firm payout denials. This branch extends the original React/Vite, TypeScript, Tailwind and Supabase project. The original approval, ranking and public profile pages remain outside the active route tree. The Node handler renders pages server-side and serves the reviewed data, media and sitemap. Vite builds browser assets only.

## Run a disposable demo without Docker

Use Node 22.12+ or Node 24, npm and a modern browser.

```sh
npm ci
npm run demo
```

Open http://127.0.0.1:8080. Use trader@example.test to submit a fictional case, then sign out in My cases and use reviewer@example.test at /admin/cases. Read each simulated email code from the local terminal. The test inbox accepts only @example.test addresses. This loopback-only fixture uses PGlite, memory storage and simulated email. Restarting clears changes. Never expose the fixture on a network. The deployed handler cannot select this adapter through an environment variable.

## Configure Supabase staging

Use an **empty isolated project**. The migration changes access policies, triggers and Realtime for the legacy tables. Never run it on a live feed. Use fictional details and synthetic screenshots only. No deployment or social credentials are included.

1. Install dependencies with npm ci. Start Docker and run npx supabase start from the repository root. On a fresh instance the CLI applies the ordered migrations and supabase/seed.sql. For an existing disposable local instance, npx supabase db reset --local rebuilds it and erases its local data.
2. Copy .env.example to .env.local. Set the URL, publishable key and server service-role key from npx supabase status. Use the matching Postgres URL with access to the private pfk schema. All configuration stays on the server. Never prefix secrets with VITE_. For hosted staging use a TLS-secured pooler URL and configure the site's HTTPS origin.
3. Enable email confirmation, disable anonymous sign-in, and use the code template from supabase/code.html for both signup confirmation and magic link email. Local config sets these automatically. Read local mail in Mailpit at http://127.0.0.1:54324. Hosted Auth also needs an approved test mail provider and its own provider-level rate limits.
4. Run npm run dev and open http://localhost:8080. This builds the client and starts Node. Restart after edits. npm run preview serves an existing build with .env.local.
5. Sign in once for each test identity. Assign roles in the SQL editor as an operator. Replace test emails with the verified staging inboxes. Refresh the app after changing roles.

```sql
insert into public.user_roles(user_id,role)
select id,'moderator' from auth.users
where email='reviewer@example.test' and email_confirmed_at is not null
on conflict do nothing;

-- Only after independently verifying representation for this fictional firm.
insert into pfk.reps(user_id,firm_id)
select u.id,f.id from auth.users u cross join public.firms f
where u.email='representative@example.test' and u.email_confirmed_at is not null
and f.demo and f.name='Aurex Peak' on conflict do nothing;
```

The historical migrations include sample companies. The new migration quarantines all legacy data and closes public and authenticated storage access. Only explicitly marked fictional firms are available to the app. The seed has four firms and seven reports. Rule URLs under .example are fictional references.

## Editorial workflow

- Start /submit without signing in. The browser keeps the form and file in memory until email verification. Proof is optional. Traders can paste an email excerpt or other evidence, attach a PNG, JPEG or WebP up to 4 MB and 20 megapixels, or skip both. The private original is a metadata-stripped WebP re-encoding for review. The optional influencer name, influencer code, purchase source and pasted evidence are private to the trader and reviewers.
- /me shows requests for additional evidence and separate consent switches. Declining public posting allows private review. Granting permission later still requires a moderator to publish. Withdrawing posting consent immediately hides the case. Withdrawing social consent cancels pending or approved drafts.
- At /admin/cases open the report, inspect originals, and request evidence if needed. Mask identifying pixels by dragging over them. Zoom, inspect, and check the manual review declaration. Include a flattened copy only after masking every identifier. Text-only publication is the default. Review all free text and sources for personal details. Each correction needs a separate sanitized public summary and a new image decision.
- Replies, reports and correction requests enter the same queue. Representatives can submit official statements only for assigned firms. Approve edited public text separately. Update case status and finding independently. Use the published case UUID from its URL as the duplicate merge target. Removal is a soft withdrawal. Audit records and private evidence are retained.
- At /admin/social, inspect the versioned caption and PNG. Approval enables an offline simulation only. A unique key and conditional state transitions enforce one draft per case version and platform. A stale revision cannot be dispatched. There is no external Buffer client or network action.
- Access tokens live in the tab session and expire per Supabase settings. Sign in again after expiry. Origin responses use no-store. Previously downloaded copies and third-party caches cannot be recalled. Keep request bodies, authorization headers, SQL parameters and private media out of infrastructure logs.

## Checks

```sh
npm run build
npm run check
npm run lint
npm test
```

The mobile integration suite uses system Chromium at /usr/bin/chromium. Set CHROMIUM for another executable. It applies the real SQL migrations to embedded PostgreSQL with stand-ins for Auth, email and Storage. It runs at 375 and 390 CSS pixels. Tests cover SSR, verified intake, owner and cross-account access, consent, redaction, corrections, previews, retry-safe drafts, replies and withdrawal.

Before enabling hosted staging, repeat the workflow with Supabase Auth and Storage. Confirm anon and unrelated JWTs cannot download or list either private bucket, cannot query evidence through PostgREST and receive no rows for another trader's case. Verify the owner and reviewer can open the original through the application. Check an invalid file and an expired token. Check the Mailpit templates, SSR HTML, canonical origin, sitemap and image generation on the intended host.

## GitHub and Vercel

Deploy pfk-staging as a Vercel Preview, leaving the production branch untouched. Use Node 22 or 24, the Other framework preset and the commands from vercel.json. With no staging configuration, npm run build:vercel renders only fictional, read-only pages from a fresh seed. It never uses existing project credentials. Login and submission are unavailable in this state.

For a full staging deployment, create a disposable Supabase project, apply the ordered migrations and fictional seed once, and configure email as described above. Scope all settings from .env.example to the pfk-staging Preview branch. Set SITE_ORIGIN to the stable branch preview origin, and set PFK_STAGING_ENABLED=true only after confirming that both the database and storage belong to that staging project. Redeploy. Preview reads and writes now go through api/index.ts. Never enable this staging flag on production. Keep the pfk schema outside exposed API schemas. Keep ALLOW_INDEX=false. A future production rollout requires replacing the seed, reviewing data retention and changing the crawler policy.

### Isolated Supabase integration check

The pfk-staging workflow starts a fresh Supabase CLI project on a disposable runner with no hosted credentials. The test reads codes from local Mailpit, checks direct PostgREST and Storage access as anonymous and unrelated accounts, and runs the browser flow against Supabase. To repeat it, use a fresh local CLI instance seeded with the seven cases, then run npm run build and PFK_LOCAL_SUPABASE=1 node --import tsx tests/mobile.ts. This test changes the disposable records. It rejects database and API endpoints outside the CLI loopback ports.
