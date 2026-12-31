#!/bin/sh
set -eu
psql -X --username postgres --dbname postgres --set ON_ERROR_STOP=on <<'SQL'
\getenv password CENTER_DB_PASSWORD
CREATE ROLE center LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'password';
CREATE DATABASE center OWNER center;
REVOKE ALL ON DATABASE center FROM PUBLIC;
SQL
