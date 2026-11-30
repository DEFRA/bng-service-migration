# Containerisation

## Usage

Docker based containerisation is used for the following:

* Substitution of cloud services during local development and unit tests where alternatives to mocking are required.
* Packaging and running of:
  * [webapp](../packages/webapp)

To run the whole service locally, follow [Run the service locally](run-locally.md).

## Prerequisites

### Hostname Resolution

During local development each Docker container name used in the local settings files **must** resolve to the local loopback address of
the development machine. On macOS and Linux, add these entries to /etc/hosts. On WSL, add them to the Windows hosts file instead (see [Run the service locally](run-locally.md#3-add-the-host-names)).

```sh
127.0.0.1       azurite
127.0.0.1       postgis
127.0.0.1       redis
```

To use the optional tools in [docker/dev-tools.yml](../docker/dev-tools.yml), also add:

```sh
127.0.0.1       pgadmin
127.0.0.1       redis_commander
```

### Secrets

The containers read secrets from files in the [Docker secrets](../docker/secrets/) directory. Git ignores everything in it.

Running **npm run local:install** from the root of the repository creates all of these files except PGADMIN_DEFAULT_PASSWORD, from the templates in [docker/azure-services](../docker/azure-services/). It never overwrites a file that already exists.

| App | Secret Name | Notes |
| ----------- | ----------- | ----------- |
| pgadmin | PGADMIN_DEFAULT_PASSWORD | Only needed for the optional tools in [docker/dev-tools.yml](../docker/dev-tools.yml). Create a file called PGADMIN_DEFAULT_PASSWORD containing a password of your choice. |
| postgis | POSTGRES_PASSWORD | The password for the postgres user. Copied from POSTGRES_PASSWORD in DATABASE_VERSION_CONTROL_ENV so that the two always match. |
| postgis | DATABASE_VERSION_CONTROL_ENV | Database settings for the migrations. Created from [local-database-version-control-env-template](../docker/azure-services/local-database-version-control-env-template). See the [database-version-control README](../packages/database-version-control/README.md) for the variables. |
| webapp | WEBAPP_ENV | Settings for the webapp, including the mock Defra ID sign-in and the journey flags. Created from [local-webapp-env-template](../docker/azure-services/local-webapp-env-template). See the [webapp README](../packages/webapp/README.md) for the variables. |

PostGIS sets the postgres password the first time it starts, from POSTGRES_PASSWORD. Changing the secret later has no effect until the data in docker/volumes/postgis is deleted.

See [Github actions workflow document](../.github/workflows/build.yaml) for build and CI details.

## Running the containers

[Run the service locally](run-locally.md) covers starting Redis, PostGIS and Azurite with **npm run docker:start-infrastructure**, then running the functions and the webapp as local processes.

The webapp can also be built and run as a container:

```sh
npm run docker:build-services
npm run docker:start-services
```

This is for checking the image, not for local development. The containerised webapp reads the same WEBAPP_ENV file, whose settings assume the webapp runs on the development machine itself, where it can reach the functions at localhost:7071 and the other containers through the host names above.

### Docker tips

You can view the running containers

```sh
# view running containers
docker ps

# view container logs
docker container logs {container_id_or_first_few_characters} -f # -f to watch log output

# stop all running containers
docker stop $(docker ps -aq)

# start all stopped containers
docker start $(docker ps -aq)

# remove all stopped containers
docker rm $(docker ps -aq)

# stop one container
docker stop {container id or container name}

# start one stopped container
docker start {container id or container name}

# remove one stopped container
docker rm {container id or container name}
```

Alternatively, see the docker related NPM scripts in [package.json](../package.json) for additional stop commands, including `npm run docker:stop` to stop all containers.

## Troubleshoot

### Postgis Container

On Linux and WSL the postgis container can fail to start because it cannot write to its data directory. The container logs show:

```sh
chmod: /var/lib/postgresql/data: Operation not permitted
The files belonging to this database system will be owned by user "postgres".
This user must also own the server process.
```

The container runs as the postgres user, which has the user ID 70. To fix it, give that user the data directory, from the root of the repository:

```sh
sudo chown -R 70:70 docker/volumes/postgis
```

### Apple Silicon

The postgis images are only published for amd64 processors, so [docker/infrastructure.yml](../docker/infrastructure.yml) sets `platform: linux/amd64` for postgis. Docker Desktop runs it under emulation. Without that setting, Docker fails with `no matching manifest for linux/arm64/v8`.

## Cloud Service Containers

### Redis

A [Redis container](https://hub.docker.com/_/redis/) provides a substitute for [Azure Cache For Redis](https://azure.microsoft.com/en-gb/services/cache/). A [Redis Commander container](https://hub.docker.com/r/rediscommander/redis-commander/#!) provides a Graphical User Interface for the Redis container.

### Postgres

A [Postgres container](https://hub.docker.com/_/postgres/) provides a substitute for [Azure Database For Postgres](https://azure.microsoft.com/en-gb/services/postgresql/). A [pgadmin4 container](https://hub.docker.com/r/dpage/pgadmin4/#!) provides a Graphical User Interface for the Postgres container.

### Azure Storage

An [Azurite container](https://hub.docker.com/_/microsoft-azure-storage-azurite) provides a substitute for [Azure Storage](https://docs.microsoft.com/en-us/azure/storage/common/storage-introduction).
