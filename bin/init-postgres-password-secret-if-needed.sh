#!/bin/sh

# docker/infrastructure.yml reads the password for the postgis container from this Docker secret.
# Take it from DATABASE_VERSION_CONTROL_ENV so the database and the migrations always use the same password.

# These are file paths, not secrets.
POSTGRES_PASSWORD_DOCKER_SECRET="docker/secrets/POSTGRES_PASSWORD" # pragma: allowlist secret
DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET="docker/secrets/DATABASE_VERSION_CONTROL_ENV" # pragma: allowlist secret

if [ -L ${POSTGRES_PASSWORD_DOCKER_SECRET} ]; then
  echo ${POSTGRES_PASSWORD_DOCKER_SECRET} symbolic link exists
elif [ -f ${POSTGRES_PASSWORD_DOCKER_SECRET} ]; then
  echo ${POSTGRES_PASSWORD_DOCKER_SECRET} file exists
elif [ ! -f ${DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET} ]; then
  echo ${DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET} not found, so ${POSTGRES_PASSWORD_DOCKER_SECRET} has not been created
  exit 1
else
  POSTGRES_PASSWORD=$(. ./${DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET} && echo "${POSTGRES_PASSWORD}")
  if [ -z "${POSTGRES_PASSWORD}" ]; then
    echo POSTGRES_PASSWORD is empty in ${DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET}, so ${POSTGRES_PASSWORD_DOCKER_SECRET} has not been created
    exit 1
  fi
  echo "${POSTGRES_PASSWORD}" > ${POSTGRES_PASSWORD_DOCKER_SECRET}
  echo Created ${POSTGRES_PASSWORD_DOCKER_SECRET} from ${DATABASE_VERSION_CONTROL_ENV_DOCKER_SECRET}
fi
