#!/bin/sh

# Runs once, from the root of the repository, after the development container is created.
set -e

WEBAPP_ENV=docker/secrets/WEBAPP_ENV

# Install the detect-secrets git hook and activate its Python virtual environment in every bash terminal.
.devcontainer/scripts/install-detect-secrets.sh
ACTIVATE_DETECT_SECRETS=". ${HOME}/Software/python/virtual-envs/bng/bin/activate"
grep -qxF "${ACTIVATE_DETECT_SECRETS}" ${HOME}/.bashrc || echo "${ACTIVATE_DETECT_SECRETS}" >> ${HOME}/.bashrc

# Install node modules and create the local configuration files and Docker secrets.
npm i
npm run local:install

# The postgis container runs as the postgres user (uid 70) and must be able to write to its data directory.
mkdir -p docker/volumes/postgis
sudo chown 70:70 docker/volumes/postgis || echo "Could not change the owner of docker/volumes/postgis. If postgis fails to start, see docs/run-locally.md"

if ! grep -q KEEP_ALIVE_TIMEOUT_MS ${WEBAPP_ENV}; then
  echo "# Override the default Node.js keep alive timeout." >> ${WEBAPP_ENV}
  echo "# This is important for file uploads in containerised development environments." >> ${WEBAPP_ENV}
  echo "export KEEP_ALIVE_TIMEOUT_MS=\"10000\"" >> ${WEBAPP_ENV}
fi
