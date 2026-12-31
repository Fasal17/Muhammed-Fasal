#!/usr/bin/env bash
# Isolated TLS rehearsal. Use only local PostgreSQL binaries, never an existing DB.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../private"
root=$(mktemp -d)
bin=${PG_BIN:?Set PG_BIN to the absolute PostgreSQL server bin directory}
client=${PG_CLIENT_BIN:-$bin}
cleanup() {
  if [[ -n ${gunicorn_pid:-} ]]; then
    kill "$gunicorn_pid" 2>/dev/null || true
    wait "$gunicorn_pid" || true
  fi
  if [[ -f $root/data/postmaster.pid ]]; then
    "$bin/pg_ctl" -D "$root/data" -m fast -w stop
  fi
  python -c 'import shutil,sys;shutil.rmtree(sys.argv[1])' "$root"
}
trap cleanup EXIT
unset PGSERVICE PGHOSTADDR PGSSLCERT PGSSLKEY PGOPTIONS PGUSER PGPASSWORD PGDATABASE PGHOST PGPORT
export PRODUCTION=1 PRIVATE_HOST=127.0.0.1 OWNER=qa HSTS_SUBDOMAINS=1 HSTS_PRELOAD=1
export DJANGO_SECRET_KEY="$(openssl rand -hex 48)"
export PGDATABASE=mf_stage PGHOST=127.0.0.1 PGUSER="$(id -un)" PGPORT=55487
export PGSSLROOTCERT="$root/server.crt" PGSSLMODE=verify-full
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' -keyout "$root/server.key" -out "$PGSSLROOTCERT" 2>"$root/cert.log"
openssl rand -hex 32 >"$root/pw"
"$bin/initdb" -D "$root/data" --no-locale -E UTF8 --auth-local=peer --auth-host=scram-sha-256 --pwfile="$root/pw" >"$root/init.log"
cat >>"$root/data/postgresql.conf" <<EOF
ssl=on
ssl_cert_file='$root/server.crt'
ssl_key_file='$root/server.key'
port=$PGPORT
listen_addresses='127.0.0.1'
unix_socket_directories='$root'
EOF
"$bin/pg_ctl" -D "$root/data" -l "$root/server.log" -w start || { tail "$root/server.log"; exit 1; }
export PGPASSWORD="$(cat "$root/pw")"
# Maintenance clients use peer authentication in a private Unix socket directory.
# Gunicorn, Django migrations and restore verification always use verified TLS.
peer() { env -u PGSSLMODE -u PGPASSWORD PGHOST="$root" "$@"; }
peer "$client/createdb" "$PGDATABASE"
python manage.py migrate --noinput --verbosity 0
python manage.py check --deploy --fail-level WARNING
if [[ ${CHECK_LIVE_GITHUB:-0} == 1 ]]; then
  python manage.py process_jobs
  python manage.py shell -c 'from center.models import Check;d=Check.objects.get(kind="GitHub").data; assert "error" not in d;print("Worker fetched",len(d["workflows"]),"workflows,",len(d["deployments"]),"deployments")'
fi
python manage.py shell -c '
from django.db import connection
from django.contrib.auth import get_user_model
from django_otp.plugins.otp_totp.models import TOTPDevice
import secrets
with connection.cursor() as c:
 c.execute("select version from pg_stat_ssl where pid=pg_backend_pid() and ssl")
 print("Verified database connection",c.fetchone()[0])
user=get_user_model().objects.create_superuser("qa",password=secrets.token_hex(32))
TOTPDevice.objects.create(user=user)
'
gunicorn center.wsgi:application --bind 127.0.0.1:18443 --certfile "$PGSSLROOTCERT" --keyfile "$root/server.key" --error-logfile "$root/app.log" &
gunicorn_pid=$!
sleep 1
curl --retry 5 --retry-connrefused --silent --show-error --fail --cacert "$PGSSLROOTCERT" https://127.0.0.1:18443/ -o "$root/login"
grep -q 'Authenticator code' "$root/login"
python manage.py shell -c '
import os,secrets,ssl,http.cookiejar,urllib.request,urllib.parse
from django_otp.oath import totp
from django_otp.plugins.otp_totp.models import TOTPDevice
device=TOTPDevice.objects.get()
password=secrets.token_hex(36)
device.user.set_password(password)
device.user.save()
url="https://127.0.0.1:18443/"
ctx=ssl.create_default_context(cafile=os.environ["PGSSLROOTCERT"])
cookies=http.cookiejar.CookieJar()
client=urllib.request.build_opener(urllib.request.HTTPSHandler(context=ctx),urllib.request.HTTPCookieProcessor(cookies))
client.open(url,timeout=6).close()
token=next(c.value for c in cookies if c.name=="csrftoken")
body=urllib.parse.urlencode(dict(password=password,otp=str(totp(device.bin_key)).zfill(6),csrfmiddlewaretoken=token)).encode()
req=urllib.request.Request(url,data=body,headers={"Origin":url[:-1]})
with client.open(req,timeout=8) as res:
 assert b"What needs my attention?" in res.read()
 assert res.headers.get("Strict-Transport-Security")
 assert any(c.name=="sessionid" and c.secure for c in cookies)
print("HTTPS owner login, MFA, HSTS and secure session verified")
if os.getenv("CHECK_LIVE_GITHUB")=="1":
 from center.models import Check
 data=Check.objects.get(kind="GitHub").data
 with client.open(url+"Deployment/",timeout=8) as res:
  page=res.read().decode()
  assert all(item["sha"] in page for item in data["deployments"])
  assert all(item["html_url"] in page for item in data["workflows"])
 print("Owner deployment view matched live GitHub records")
'
peer "$client/pg_dump" -Fc -f "$root/backup.dump" "$PGDATABASE"
peer "$client/createdb" mf_restore
peer "$client/pg_restore" --exit-on-error --no-owner -d mf_restore "$root/backup.dump"
PGDATABASE=mf_restore python manage.py shell -c 'from django_otp.plugins.otp_totp.models import TOTPDevice;assert TOTPDevice.objects.get().user.username=="qa";print("Restore verified in separate database")'
