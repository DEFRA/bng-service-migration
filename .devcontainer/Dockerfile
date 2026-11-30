# Debian 12 (bookworm). Docker in Docker and Node.js are added by the features listed in devcontainer.json.
FROM mcr.microsoft.com/devcontainers/base:bookworm

COPY scripts/install-packages.sh /tmp/scripts/install-packages.sh
RUN /tmp/scripts/install-packages.sh && rm -rf /tmp/scripts
