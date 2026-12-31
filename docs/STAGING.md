# Staging verification

## What actually ran

No production resources were created. The latest read of [GitHub Actions](https://github.com/Fasal17/Muhammed-Fasal/actions/runs/51531312741) and the GitHub Pages deployment status both reported success for main at `ecc5f12b65534d06649c24482d5b6f29d7de1b78`. This was the pre-upgrade commit. The read-only worker pulled five workflows and five deployments. The authenticated deployment page contained the same SHAs and workflow URLs. GitHub returned the statuses. Public availability of that release was not probed.

An isolated production-mode rehearsal ran Django migrations, deployment checks, PostgreSQL 16.16 using TLS 1.3 with full certificate verification, HTTPS Gunicorn, owner login with a one-time code, HSTS and secure cookies. A custom-format PostgreSQL backup restored into a second database and the owner’s MFA record was checked. The clients used a private peer-authenticated Unix socket for maintenance. The test database, private keys, backup and temporary account were destroyed on exit. These results do not establish readiness of a hosted database or its backups.

Fourteen isolated Django tests passed. The integration browser check submitted one synthetic inquiry and recorded one consented project open, each stored exactly once. The new accessible name is “MF — Muhammed Fasal, home”. The prior name is preserved after the initials. Visible copy and destinations are unchanged. All 16 rendered comparisons passed with this single explicit label exception and both homepage themes had zero axe violations in Chromium. Mobile Chromium emulation passed the new menu, case dialog and lab touch flow. Firefox and WebKit downloads were blocked by the cloud domain policy. No physical device was available.

## Reproduce the service checks

From the checkout root with the dependencies in [GALAXY.md](GALAXY.md) installed and a non-root local user, run the following with PostgreSQL 16 server and client tools and OpenSSL. Use the same major version for server and clients. If the client binaries live elsewhere set PG_CLIENT_BIN to their absolute directory.

```sh
PG_BIN="$(pg_config --bindir)" bash qa/postgres.sh
```

To also verify the deployment page against real data, supply GH_READ_TOKEN as a server secret and set CHECK_LIVE_GITHUB=1 for this command. The Cloud session's GitHub connection worked for these reads. Do not copy a Cloud credential into a hosting platform. Use a dedicated fine-grained read-only token on that platform. CI omits live reads.

## Private hosting

Keep the repository root as the build context for a Python 3.12 service. Install `pip install -r private/requirements.txt`. Use the commands in private/Procfile for a web process and a single supervised worker. Configure the variables from GALAXY.md using the host's secret manager. Set up PostgreSQL, HTTPS and proxy trust before bringing up the web service. Run the migrations and enroll the owner through a private terminal as described in the guide. Never expose the worker as an HTTP service. A managed host and database can incur fees.

The web process expects the proxy to supply the original HTTPS scheme to Gunicorn. Only trust specific upstream proxy IPs. Terminate TLS at a trusted host and prevent direct public access to Gunicorn. Set HSTS_SUBDOMAINS and HSTS_PRELOAD to 1 only if all subordinate hosts can permanently support HTTPS and the domain owner opts into this policy. The isolated check enabled both on its temporary endpoint. It did not register any domain for preloading.

The worker batches jobs every minute, polls GitHub about every 15 minutes and shows alerts in Overview. Each alert links to the Deployment record. Manual refresh is limited to two attempts per minute. No notification messages are sent. Run either the supervised worker or the existing once-per-minute cron command. For a standalone check run from private with DJANGO_SECRET_KEY set and migrations applied.

```sh
python manage.py check_integrations --provider github
python manage.py check_integrations --provider ai
```

The AI check validates model and pricing settings and performs a read-only model lookup. It never sends prompts or generates content. A lookup does not verify model support for structured responses. Confirm the selected model's current per-million rates, set a positive daily spending limit and enforce a provider-side budget before queueing any paid operation. No provider response was generated during this work. Use the secure Cloud environment editor for OPENAI_API_KEY and the four AI settings. Review and apply the draft to the running environment, and publish the cloud configuration to reuse it in new tasks. This is separate from deploying the portfolio.

## Device checks

Serve the verified public artifact from 127.0.0.1 port 8103. Run `python qa/mobile.py chromium` for touch emulation. The same script accepts firefox and webkit with their Playwright binaries. For a dedicated Android test phone on an authorized workstation with Chrome open and USB debugging already authorized, forward only the local test ports using Android platform tools. Keep the phone in portrait orientation. The script creates a test tab, uses the device viewport and closes its own tab.

```sh
adb reverse --no-rebind tcp:8103 tcp:8103
adb forward --no-rebind tcp:9311 localabstract:chrome_devtools_remote
python qa/mobile.py android
adb forward --remove tcp:9311
adb reverse --remove tcp:8103
```

Only remove forwards established for this test. A real iPhone still requires an iOS device or an authorized device lab. These device steps have not been run here.
