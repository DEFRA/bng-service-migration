#!/bin/sh

# The geoprocessing service delegates to native code that requires this environment variable for Azurite connectivity.
# Environment variables set through Node.js do not appear to propagate to native code.
export AZURE_STORAGE_CONNECTION_STRING="${AZURITE_STORAGE_CONNECTION_STRING:-DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://localhost:10000/devstoreaccount1;}"

POSTGRES_PASSWORD_SECRET_PATH=docker/secrets/POSTGRES_PASSWORD

destroy_test_double_infrastructure=0

# Remove the unit test Postgres instance, and any test double infrastructure this script started,
# however the script ends, including when it is interrupted.
clean_up () {
  npm run --silent docker:stop-unit-test-postgres > /dev/null 2>&1
  echo Unit test Postgres instance has been removed
  if [ ${destroy_test_double_infrastructure} = 1 ]; then
    npm run docker:stop-test-double-infrastructure
    echo Test double infrastructure has been destroyed
  fi
}
trap clean_up EXIT
trap 'exit 130' INT TERM

./bin/init-babel-config-if-needed.sh
./bin/init-jest-database-version-control-env-file.sh

if [ ! -f ${POSTGRES_PASSWORD_SECRET_PATH} ]; then
  echo Creating ${POSTGRES_PASSWORD_SECRET_PATH} for unit tests
  echo postgres > ${POSTGRES_PASSWORD_SECRET_PATH}
fi

# The unit tests use Azurite, so reuse it if it is already running. They do not use the Postgres
# instance on port 5432, which holds local development data, but one of their own (see below).
if nc -z localhost 10000 && nc -z localhost 10001; then
  echo Test double infrastructure is running
else
  echo Setting up test double infrastructure
  destroy_test_double_infrastructure=1
  npm run docker:start-test-double-infrastructure
fi

npm run docker:start-unit-test-postgres || exit 1

jest --runInBand

# Use the exit code from Jest as the script exit code so that test
# failures are propagated to any continuous integration/deployment
# pipeline.
exit $?
