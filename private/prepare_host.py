"""Create a single-host Compose configuration without displaying any secrets."""
import argparse
import os
import re
import secrets
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hostname", help="Dashboard DNS hostname, without protocol or path")
    parser.add_argument("--output", type=Path, default=Path(__file__).with_name(".env"))
    args = parser.parse_args()
    host = args.hostname.lower()
    if host != "localhost" and (
        "." not in host or len(host)>253 or not all(
            re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part)
            for part in host.split(".")
        )
    ):
        parser.error("Supply a DNS hostname only")
    values = {"PRIVATE_HOST":host, "OWNER":"owner"}
    if host == "localhost":
        values.update(BIND_ADDRESS="127.0.0.1", HTTP_PORT="18080", HTTPS_PORT="18444")
    for key in ("DJANGO_SECRET_KEY", "CENTER_DB_PASSWORD", "POSTGRES_PASSWORD"):
        values[key]=secrets.token_hex(48)
    try:
        fd=os.open(args.output, os.O_WRONLY|os.O_CREAT|os.O_EXCL, 0o600)
    except FileExistsError:
        parser.error("Configuration already exists. Keep it to preserve database access.")
    with os.fdopen(fd,"w") as config:
        config.writelines(f"{k}={v}\n" for k,v in values.items())
    print("Created private configuration. Back it up securely before starting the database.")

if __name__=="__main__":
    main()
