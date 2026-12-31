FROM postgres:17-bookworm@sha256:b05ed042e6779f57c6a9b67eb475035c254a7ac8b6dfb1280491aa5bd83da3b8
COPY --chmod=755 start.sh /usr/local/bin/center-postgres
COPY --chmod=755 account.sh /docker-entrypoint-initdb.d/10-account.sh
ENTRYPOINT ["/usr/local/bin/center-postgres"]
