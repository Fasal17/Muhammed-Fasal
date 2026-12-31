# Galaxy Hacker owner guide

See [staging verification](STAGING.md) for updated provider checks, worker setup, TLS, backup and device testing.

Use the existing checkout on `portfolio-v2-content-locked`. The public site runs independently. The private application needs its own host. The legacy Sveltia editor at `admin/` still targets main. Never use its save operation for these drafts.

## Run the public site

From the checkout root use Node 24 and Python 3.12. Put temporary files outside the site. The build uses Chromium to pre-render the published hero and menu through the site's renderer. Use a fresh output directory each time.

```sh
python -m venv ../mf-env
. ../mf-env/bin/activate
pip install playwright==1.62.0
python -m playwright install --with-deps chromium  # if no system chromium
BASE=ecc5f12b65534d06649c24482d5b6f29d7de1b78
node scripts/validate-content.js
OUT=$(mktemp -d)
python qa/build.py "$BASE" "$OUT/Muhammed-Fasal"
python -m http.server 8102 --bind 127.0.0.1 --directory "$OUT"
```

Visit the project path `/Muhammed-Fasal/`. To serve at root, point the server at the generated subdirectory. The original raw checkout supports dynamic JSON loading too. **Never serve the checkout as a deployment directory.** For testing a PR, substitute the independently trusted PR base SHA. A changed base with different originals must stop the build for review. Do not refresh qa/base.sha.

Select a star to read a case. Copy the Case link URL from its dialog. Back and Escape close cases. Enable Mini Fasal in the top bar. Hold the character or press Enter while focused on it to open the guide and motion settings. The Lab provides guided exercises, an optional fixed-command terminal and a link to the original quiz. No service worker or PWA is installed.

## Command Center

Install in a private environment with filesystem access to this checkout. Keep the checkout read-only for the application. Use a separate writable database and secret manager. For a local session, set a random secret once in the shell and reuse it for all processes.

```sh
. ../mf-env/bin/activate
pip install -r private/requirements.txt
export DJANGO_SECRET_KEY="$(openssl rand -hex 48)"
export OWNER=owner
cd private
python manage.py migrate
python manage.py createsuperuser --username "$OWNER"
python manage.py enroll
python manage.py runserver 127.0.0.1:8121
```

Enroll from a private interactive terminal. Scan the QR with a TOTP authenticator and enter its code. Protect the terminal from recording. Only the configured superuser with a verified device can enter. No public registration. Keep an encrypted database backup for recovery. The local SQLite database defaults to the parent of the checkout. Set MF_DB to change its absolute path. Run `python manage.py test` from private for isolated tests.

Use Overview for tasks, Ctrl/Cmd+K for search, More for mobile tools. Edit displays locked source JSON and an editable private proposal. Save to compare revisions, toggle the text preview width, restore a previous version as a new one or export a proposal. Discard removes all revisions for the selected key. A conflict returns HTTP 409. Copy any unsaved changes before reloading. Appearance stores private previews only. Inbox accepts tags and archiving. Draft reply never sends mail. Activity can be searched by actor, outcome, action or ISO date.

Schedule `python manage.py process_jobs` once per minute in the same environment, even with AI disabled. It processes up to five queued suggestions, expires stuck work and purges old data. Reload AI to check results. Cancel prevents queued work or discards late results. Already dispatched requests can still incur fees. No model has a publication, shell, file or network tool.

## Optional services

| Setting | Purpose |
|---|---|
| PUBLIC_ORIGIN | Exact public origin without path or trailing slash. For Pages use https://fasal17.github.io. Other projects at this origin share this trust boundary. |
| CONTACT, ANALYTICS | Set each desired flag to 1 at both build and runtime. Both default off. |
| STATION | Build-only private service origin, HTTPS or loopback HTTP for development. Only the receive endpoints need to accept cross-origin submissions. |
| VITALS_DIR | Build-only path to the web-vitals package when analytics is enabled. |
| GH_READ_TOKEN | Server-only fine-grained GitHub token for this repo with read access to metadata, contents, deployments and actions. |
| OPENAI_API_KEY, AI_MODEL | Server-only paid OpenAI API account and Responses model supporting structured outputs. |
| AI_INPUT_USD_M, AI_OUTPUT_USD_M, AI_DAILY_USD | Positive USD rates per million tokens and daily budget. Supply current upper-bound rates for the selected model. |
| PRODUCTION, PRIVATE_HOST | Set PRODUCTION=1 and the private hostname in production. Use a strong stable DJANGO_SECRET_KEY and OWNER. |
| PGDATABASE, PGUSER, PGHOST, PGPORT, PGPASSWORD, PGSSLROOTCERT | PostgreSQL database and libpq settings. Require certificate verification and restrict DB permissions. |

Install the optional vendor dependency outside the checkout with `npm install --prefix ../mf-vendor web-vitals@6.2.3`. Export VITALS_DIR pointing to its node_modules/web-vitals directory. Rebuild with the flags and STATION. Never pass provider keys into the build. For local integration use PUBLIC_ORIGIN=http://127.0.0.1:8104 and STATION=http://127.0.0.1:8121 and serve the flagged artifact on port 8104. Run `TEST_SIGNALS=1 python qa/private_browser.py` from the root with 8121 free. This starts its own isolated Django instance.

Visitors opt in per page visit under Contact. The site sends coarse size groups, LCP, CLS, INP and selected action counts without profile IDs. Stopping disables further events. Contact submissions are saved separately and counted server-side after persistence when analytics is configured. Mail links and PDF clicks cannot prove receipt. Field reports use 7 or 30 UTC days including today and the preceding equal interval. Samples are event counts, not unique visitors. Treat public input as unverified. First retained observation can advance with retention. Percentiles require 20 samples per group. Import a local Lighthouse JSON file with `python manage.py import_lab /path/to/report.json`. Never infer field INP from lab blocking time.

Deployment refresh fetches main workflows, latest job conclusions, recent github-pages deployments and comparison SHAs on demand and through the worker about every 15 minutes. Raw build logs are excluded. Inspect failed jobs in GitHub. The dashboard marks cached checks older than 24 hours stale. A GitHub success status does not prove the public site still responds.

AI receives selected public records or manually redacted inquiry excerpts and relevant aggregates for report tasks. Review before queueing. Treat output as untrusted. Provider storage is disabled on the request. Review provider retention terms separately. The worker reserves conservatively for 24,000 input and 1,200 output tokens per request. Configure provider-side limits as additional protection. Pricing changes, timeouts or malformed responses can affect actual billing and usage records. No provider is necessary for local editing.

Retain aggregate metrics, reports, jobs, inquiries, reply drafts and activity for 90 days, rate-limit buckets for up to two days and editorial drafts until discarded. Sessions expire after 30 minutes or browser close. Restrict logs at the proxy, disable request body logging, anonymize addresses, set matching backup retention and use edge rate limits. The application uses the direct client address for short-lived hashed throttle buckets. A shared proxy can cause shared throttling.

## Hosting after explicit approval

1. Run the commands and tests in .github/workflows/content-lock.yml. The workflow is validation only. Build with the trusted base. Publish only the generated project directory as a Pages artifact. It includes baseline public assets and pages, unchanged admin, explicit lab/experience files and generated fallback. It excludes private, qa, docs, scripts, root README, credentials, databases and logs. Do not point Pages at this branch root.
2. Host Django separately behind TLS with a trusted reverse proxy that sets the WSGI scheme correctly and strips forged forwarded headers. Restrict private routes to the owner. Set the production options, migrate, enroll, run `python manage.py check --deploy`, then run `gunicorn center.wsgi:application --bind 127.0.0.1:8121` from private. Run the worker schedule. Hosting, PostgreSQL and model usage may incur charges.
3. Verify the public base path, certificate viewer, PDF, quiz, admin login boundary and provider health in staging before requesting release approval. Never install Sveltia credentials in Django.
4. For rollback, retain the previous verified public artifact and private image with its database backup. Obtain approval, redeploy the prior artifact and restore a compatible service version. Stop the worker before a database restore and preserve newer drafts separately. No reset, force push or content rewrite is required.
