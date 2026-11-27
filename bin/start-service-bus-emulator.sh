#!/bin/sh

# Start the Azure Service Bus emulator and the SQL Server it uses, and wait until the emulator is ready.
# Both are Microsoft software with their own licence terms, which you accept by running this script with
# ACCEPT_EULA=Y. The first run saves that, with a generated SQL Server password, to
# docker/secrets/SERVICE_BUS_EMULATOR_ENV.
SERVICE_BUS_EMULATOR_ENV=docker/secrets/SERVICE_BUS_EMULATOR_ENV
SERVICE_BUS_EMULATOR="docker compose -f docker/service-bus-emulator.yml"

if [ ! -f ${SERVICE_BUS_EMULATOR_ENV} ]; then
  if [ "${ACCEPT_EULA}" != "Y" ]; then
    echo "The Service Bus emulator and SQL Server need you to accept their licence terms:"
    echo "  https://github.com/Azure/azure-service-bus-emulator-installer/blob/main/EMULATOR_EULA.txt"
    echo "  https://go.microsoft.com/fwlink/?LinkId=746388"
    echo "To accept them, run: ACCEPT_EULA=Y npm run docker:start-service-bus-emulator"
    exit 1
  fi
  # SQL Server needs a password with upper and lower case letters, digits and symbols.
  printf 'ACCEPT_EULA=Y\nMSSQL_SA_PASSWORD=Sb1-%s\n' "$(openssl rand -hex 16)" > ${SERVICE_BUS_EMULATOR_ENV}
  echo Created ${SERVICE_BUS_EMULATOR_ENV}
fi

${SERVICE_BUS_EMULATOR} up -d || exit 1

echo Waiting for the Service Bus emulator to start
attempts=0
until curl -sf http://localhost:5300/health > /dev/null 2>&1; do
  attempts=$((attempts + 1))
  if [ ${attempts} -ge 180 ]; then
    echo "The Service Bus emulator did not start within three minutes. To see why, run:"
    echo "  ${SERVICE_BUS_EMULATOR} logs servicebus-emulator"
    exit 1
  fi
  sleep 1
done

echo "The Service Bus emulator is ready on port 5672. The functions connect to it with this setting in"
echo "packages/azure-functions/local.settings.json:"
echo '  "OPERATOR_SB_CONNECTION_STRING": "Endpoint=sb://localhost;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=SAS_KEY_VALUE;UseDevelopmentEmulator=true;"'
