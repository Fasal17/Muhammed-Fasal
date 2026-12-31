#!/bin/sh
set -eu
# The signing key stays on a database-only volume. Clients mount only the cert.
mkdir -p /tls /trust
if ! test -s /tls/server.key || ! openssl x509 -checkend 2592000 -noout -in /tls/server.crt 2>/dev/null; then
    openssl req -x509 -newkey rsa:3072 -nodes -days 730 -subj /CN=db \
      -addext 'subjectAltName=DNS:db' -keyout /tls/server.key -out /tls/server.crt
fi
chown postgres:postgres /tls/server.key /tls/server.crt
chmod 600 /tls/server.key
install -m 644 /tls/server.crt /trust/server.crt
exec docker-entrypoint.sh postgres -c ssl=on -c ssl_cert_file=/tls/server.crt -c ssl_key_file=/tls/server.key
