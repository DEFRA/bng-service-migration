#!/bin/sh

# Start an empty Postgres instance on port 5433 for the unit tests, and wait until it accepts connections.
# Any instance left behind by an interrupted run is removed first, so the tests never see old data.
UNIT_TEST_POSTGRES="docker compose -f docker/infrastructure.yml --profile unit-test"

${UNIT_TEST_POSTGRES} rm -f -s -v postgis-unit-test > /dev/null 2>&1
${UNIT_TEST_POSTGRES} up -d postgis-unit-test || exit 1

echo Waiting for the unit test Postgres instance to accept connections
attempts=0
# Only the fully started server listens on TCP, so this also waits for init.sql to finish.
until ${UNIT_TEST_POSTGRES} exec -T postgis-unit-test pg_isready -q -h 127.0.0.1 -U postgres > /dev/null 2>&1; do
  attempts=$((attempts + 1))
  if [ ${attempts} -ge 120 ]; then
    echo The unit test Postgres instance did not start within two minutes
    exit 1
  fi
  sleep 1
done
echo The unit test Postgres instance is ready on port 5433
