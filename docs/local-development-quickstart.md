# Local Development Quickstart

A [containerised development environment](https://code.visualstudio.com/docs/devcontainers/containers) sets up everything in [Run the service locally](run-locally.md) for you, inside a Visual Studio Code development container.

Creating the development container:

* points the host names azurite, postgis, redis, pgadmin and redis_commander at the container itself
* installs Node.js 24.22.1, Azure Functions Core Tools v4, Docker (for Docker in Docker), netcat and Python 3 virtual environment support
* adds the Visual Studio Code extensions for Docker, Azure Functions and Standard JS
* installs the detect-secrets git hook
* runs **npm i** and **npm run local:install**, which create the settings files and Docker secrets, including the mock Defra ID sign-in

The development environment as code approach ensures that all developers utilise a common development environment without having to follow detailed setup instructions
that could be erroneous, incomplete or followed incorrectly.

## Prerequisites

* Docker Desktop on macOS (Intel or Apple Silicon) or Windows, or **rootful** Docker Engine on Linux
  * The development container uses the [Docker in Docker feature](https://github.com/devcontainers/features/tree/main/src/docker-in-docker), so it runs as a privileged container.
  * Care **must** be taken as privileged containers can access the host.
    * Using development containers within a virtual machine is recommended to reduce security risks.
  * Although development containers run as an unprivileged **vscode** user, this user has passwordless sudo access.
* Visual Studio Code with the [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
* If an existing local development environment has been configured manually **it is recommended that a backup of it is created before proceeding**.

You do not need to install Node.js, Azure Functions Core Tools or detect-secrets on your own machine, or add anything to its hosts file.

### Setup GitHub Credential Sharing

Visual Studio Code development containers provide inbuilt support for [accessing git credentials without copying them to the container](https://code.visualstudio.com/remote/advancedcontainers/sharing-git-credentials). Ensure that your local environment is set up to allow git credential sharing.

## Create A Development Container

* A development container can be created from either an existing directory on the development machine containing the repository contents or from a repository URL.
  * An existing directory provides easier access to the code outside the container using a bind mount.
  * When using a repository URL:
    * the code used by the container is located in a Docker volume.
    * use [git SSH URLs](https://docs.github.com/en/get-started/getting-started-with-git/about-remote-repositories) when cloning to ensure compatibility with credential sharing.

Please consult the [Microsoft documentation](https://code.visualstudio.com/docs/devcontainers/containers) for further details.

After a local directory has been selected or a repository URL has been entered it will take several minutes for the containerised development environment to be created. Internet
connection speed is a factor in how long the process takes.

## Open The Workspace

Open the Visual Studio Code workspace file (bng.code-workspace) in the root of the repository using the **File -> Open Workspace From File...** menu options in Visual Studio Code.
The workspace provides an easy way to open integrated terminals for runnable applications within the mono repository. Additionally, debug configurations are provided for:

* Runnable applications within the mono repository
  * [azure-functions](../packages/azure-functions)
  * [webapp](../packages/webapp)
* Running all Jest unit tests.
* Running  a single Jest unit test file.

## Check That Unit Tests Pass

* Open an Integrated Terminal (**File -> New Terminal** menu options) in the development container.
* Select **biodiversity-net-gain-service** from the list of available terminal options.
* Issue the command **npm test** in the terminal
  * This will take a few minutes due to initialising test doubles for cloud infrastructure where mocking is not practical.

## Settings And Secrets

**npm run local:install** has already created the settings files and Docker secrets, as described in [Run the service locally](run-locally.md#2-clone-and-configure). They sign you in with a mock of Defra ID and switch on every journey, so you do not need any real credentials.

## Run Docker Containers Substituting Cloud Infastructure

Issue the command **npm run docker:start-infrastructure** in the terminal used to run the unit tests. It could take several minutes to initialise the containers
depending on internet connection speed.

## Run The Database Migrations

The first time, and whenever you pull new migrations, issue the following commands in the same terminal:

```sh
cd packages/database-version-control
npm run local:cli-up
```

## Running Applications In The Development Container

### Application To Register Functions

* Open an Integrated Terminal (**File -> New Terminal** menu options) in the development container.
* Select **azure-functions** from the list of available terminal options.
* Issue the command **npm run start** from the terminal. This runs **func start**.

### Application To Register Web App

* Open an Integrated Terminal (**File -> New Terminal** menu options) in the development container.
* Select **webapp** from the list of available terminal options.
* Issue the command **npm run local:start** from the terminal.

Visual Studio Code forwards port 3000 to your machine. Browse to <http://localhost:3000/signin> to be signed in as "John Smith".

To run the acceptance tests against the development container, see [Run the acceptance tests](run-locally.md#run-the-acceptance-tests). Run them on your own machine, not in the development container.

## Development Container Considerations

### Using Terminals Outside Visual Studio Code

If you prefer not to use Visual Studio Code integrated terminals, the docker exec command offers an alternative way to provide a terminal. For example, issue the following command in a Linux environment on a machine running a development container (substituting the container ID or container name):

```sh
docker exec -it <<container ID or container name>> bash
```

**Using bash as the shell ensures that the Python virtual environment required by the detect secrets git hook is activated automatically**.

### Increased Latency

Use of Docker in Docker increases network latency. The increased network latency causes problems when performing file uploads from a client browser through to the development container and the
containers within it. To compensate for this increased latency, [webapp](../packages/webapp) uses an additional environment variable called **KEEP_ALIVE_TIMEOUT_MS** to tune the default HTTP keep alive timeout. Development containers use a HTTP keep alive timeout of 10000ms by default. This environment variable is added to the WEBAPP_ENV
file located in the [docker secrets](../docker/secrets/) directory. within the development container.

At the moment, the introduction of a configurable keep alive timeout for use in development containers does not seem to be enough to allow the debugging of file uploads in a development container.
Debugging a file upload to an Azurite container running in the development container appears to hang. There are two recommended workarounds until this issue is resolved:

* Run [webapp](../packages/webapp) within a development container with sufficient logging.
* Debug file uploads using an uncontainerised local development environment.

### Ongoing Maintenance

Application changes requiring local development environment updates should be applied to the development container automation wherever possible.

When the Node.js version changes, update [.nvmrc](../.nvmrc) and the version of the Node.js feature in [devcontainer.json](../.devcontainer/devcontainer.json) together.

### Backup Considerations

Pushing to GitHub or backing up regularly is recommended.

* If a development container uses a bind mount and the source of the bind mount is deleted, any local updates made in the development container **will be lost**.
* If a repository URL is cloned into a Docker volume and the volume is deleted, any local updates made in the development container **will be lost**.

### Network Connectivity Loss

If network connectivity from Docker containers is lost try restarting the docker daemon (or equivalent) on the machine running the
Visual Studio Code development container.

For example, in a Linux environment using systemd, issue the following command:

```sh
sudo systemctl restart docker
```

### Volume Permissions

The postgis container runs as the postgres user, which has the user ID 70. Creating the development container gives that user the docker/volumes/postgis directory. If postgis later fails to start with a permissions error, issue the following command from the root of the repository:

```sh
sudo chown -R 70:70 docker/volumes/postgis
```

### Orderly Container Management

Please consult the [containerisation](./containerisation.md) documentation.
