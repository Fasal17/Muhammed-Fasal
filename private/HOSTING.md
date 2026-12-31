# Hosting the private Command Center

The [portfolio](https://fasal17.github.io/Muhammed-Fasal/) runs on GitHub Pages. Its [Sveltia editor](https://fasal17.github.io/Muhammed-Fasal/admin/) writes to main. The Django dashboard runs at the root of a separate hostname. Its drafts stay in PostgreSQL. Hosting this service creates no automatic publishing connection to GitHub.

## First installation

Use a Linux server with Git, Python 3, Docker Engine with BuildKit and Docker Compose v2. Point a dedicated DNS hostname at the server, check both A and AAAA records and allow ports 80 and 443 to Caddy. Keep SSH access restricted and protect Docker access as root access. Replace the example hostname below.

```sh
git clone --single-branch --branch feature/mini-fasal-companion https://github.com/Fasal17/Muhammed-Fasal.git
cd Muhammed-Fasal/private
python3 prepare_host.py admin.example.com
docker compose config --quiet
docker compose pull proxy
docker compose build db web
docker compose up -d --no-build --pull never
docker compose ps -a
```

The generator creates a mode 0600 file named `.env` in this directory with new random secrets. Store an encrypted backup before starting the database. Keep this file out of Git and logs. Do not post the full output of `docker compose config` or container inspection commands. The database account is initialized on the first start of an empty volume. Replacing the file later can lock the application out.

Check that db is healthy, migrate exited with status 0, and web, worker and proxy are running. Only Caddy receives external traffic. Gunicorn listens on loopback shared with Caddy. Keep LOCAL_PROXY limited to this arrangement. PostgreSQL has no published port. The app verifies its server certificate and DNS name using a read-only trust volume.

Create the owner in a private, interactive SSH terminal. Use a unique password, scan the displayed QR code with an authenticator and confirm the code. Keep an encrypted recovery copy of the authenticator setup.

```sh
docker compose exec web python manage.py createsuperuser --username owner
docker compose exec web python manage.py enroll
curl -fsS https://admin.example.com/ | grep 'Owner sign in'
```

Visit the HTTPS root and verify the password and one-time code. Confirm that a signed-out visit to /Character/ also prompts for authentication. Caddy manages public certificates. Django enforces HTTPS and sends one year of HSTS for this host. Subdomain coverage and preloading are deliberately opt-in.

## Optional integrations

All provider credentials belong in server secrets. For this single-host package, add the relevant values to the protected .env file. Reapply the Compose up command and confirm proxy and worker health.

* For GitHub monitoring use GH_READ_TOKEN with repository read access to metadata, contents, Actions and deployments. Run `docker compose exec web python manage.py check_integrations --provider github`.
* For private AI suggestions set OPENAI_API_KEY, AI_MODEL, AI_INPUT_USD_M, AI_OUTPUT_USD_M and AI_DAILY_USD. Verify current prices and provider spending limits first. Run `docker compose exec web python manage.py check_integrations --provider ai`. This checks model access without generating text.
* To receive inquiries or consented metrics, review privacy requirements, set CONTACT=1 or ANALYTICS=1 and rebuild the public artifact with matching flags and STATION set to the dashboard HTTPS origin. Analytics also requires VITALS_DIR pointing at the installed web-vitals package. See the [owner guide](../docs/GALAXY.md). All projects under the configured public origin share its trust boundary. Test before releasing. The current public build has neither connection enabled.

## Maintenance

Back up PostgreSQL before every update and on a schedule. Run from private with a secure backup destination outside the checkout.

```sh
umask 077
mkdir -p "$HOME/center-backups"
backup="$HOME/center-backups/center-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T db pg_dump -U postgres -Fc center > "$backup" &&
  docker compose exec -T db pg_restore --list < "$backup" >/dev/null
```

Encrypt the dumps and keep an off-host copy. They contain private drafts and authentication data. Rehearse restoration on a second, isolated installation before relying on them. With web and worker stopped and a fresh empty center database initialized, use `docker compose exec -T db pg_restore -U postgres -d center --exit-on-error < "$backup"` there. Restore the matching application version and secrets, run migrations, and check MFA and drafts before switching traffic.

Retain the last working images and source revision. To update, review changes, pull the pinned proxy, rebuild db and web and repeat the startup checks. Apply security updates regularly, including refreshed image digests. The database checks its two-year certificate on startup and replaces it when under 30 days remain. Schedule a maintenance restart within that window. Use `docker compose down` for shutdown. Removing volumes destroys stored data.

## Rehearsal

The isolated localhost installation passed PostgreSQL 17 migrations, TLS 1.3 database verification, HTTPS with a locally trusted Caddy certificate, HSTS, secure cookies, owner password and TOTP authentication and all 12 dashboard sections. The temporary owner was removed. Public DNS, certificate issuance, production backups and live provider credentials require the future host.
