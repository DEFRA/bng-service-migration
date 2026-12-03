# Service Bus emulator

When an application is submitted, a function sends it to one of Natural England's Azure Service Bus queues:

| Function | Queue |
| --- | --- |
| ProcessApplication | `ne.bng.landowner.inbound` |
| ProcessDeveloperApplication | `ne.bng.developer.inbound` |
| ProcessCreditsPurchaseApplication | `ne.bng.order.inbound` |
| ProcessCombinedCaseApplication | `ne.bng.combined.inbound` |

Without a Service Bus, submitting an application locally fails with "Sorry, there is a problem with the service". Locally, the [Azure Service Bus emulator](https://learn.microsoft.com/en-us/azure/service-bus-messaging/overview-emulator) stands in for it. [docker/service-bus-emulator.yml](../docker/service-bus-emulator.yml) runs it with the SQL Server it uses for storage, and [Config.json](../docker/src/service-bus-emulator/Config.json) declares the four queues.

## Start it

The first time, from the root of the repository:

```sh
ACCEPT_EULA=Y npm run docker:start-service-bus-emulator
```

`ACCEPT_EULA=Y` accepts the licence terms of the [emulator](https://github.com/Azure/azure-service-bus-emulator-installer/blob/main/EMULATOR_EULA.txt) and of [SQL Server](https://go.microsoft.com/fwlink/?LinkId=746388). The first run saves that, with a generated SQL Server password, to `docker/secrets/SERVICE_BUS_EMULATOR_ENV`. After that, `npm run docker:start-service-bus-emulator` is enough.

The script waits until the emulator is ready, which takes up to a minute.

Then set the connection string in `packages/azure-functions/local.settings.json`:

```json
"OPERATOR_SB_CONNECTION_STRING": "Endpoint=sb://localhost;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=SAS_KEY_VALUE;UseDevelopmentEmulator=true;"
```

`SAS_KEY_VALUE` is the emulator's fixed key, not a placeholder to replace. If the functions are running, stop them with Ctrl+C and start them again with `func start` to pick up the setting.

## Stop it

```sh
npm run docker:stop-service-bus-emulator
```

`npm run docker:stop` stops it too, with the other containers.

## Things to know

* The emulator keeps nothing when it stops or restarts, and messages expire after an hour.
* Nothing reads the queues locally, so messages wait there until they expire.
* It listens on ports 5672 (AMQP) and 5300 (health check), on this machine only.
* SQL Server is only built for Intel processors. On Apple silicon, Docker Desktop runs it under emulation.
* The emulator is for development and testing only. Microsoft does not support it or give it a service level.
