# Run the service locally

This guide runs the webapp and the Azure Functions as local processes, and Redis, PostGIS and Azurite in Docker. It covers macOS and Linux, including Windows through WSL 2.

To work inside a Visual Studio Code development container instead, see [Local development quickstart](local-development-quickstart.md).

## What you need

| Tool | Version | Tested with | Used for |
|------|---------|-------------|----------|
| Docker | Docker Desktop, or Docker Engine with the Compose plugin (`docker compose`, not `docker-compose`) | Docker 29.9.3, Compose 5.7.1 | Redis, PostGIS and Azurite |
| nvm | 0.41.0 | 0.41.0 | Installing the right Node.js version |
| Node.js | 24.22.1, set in [.nvmrc](../.nvmrc) | 24.22.1 | Everything else |
| Azure Functions Core Tools | 4.x | 4.17.0 | Running the functions (`func`) |
| Google Chrome | Latest | | The acceptance tests only |

The Node.js version in `.nvmrc` matches the version used in continuous integration and the `engines` field in each `package.json`. Change all of them together.

## 1. Install the tools

### macOS

Install [Homebrew](https://brew.sh) first if you do not have it.

Install Docker Desktop, then start it once so that it finishes installing:

```sh
brew install --cask docker-desktop
open -a Docker
```

If Docker Desktop is already installed, you only need `open -a Docker`. If you run `brew install` anyway, it stops with `Error: docker-desktop: It seems there is already an App at '/Applications/Docker.app'`. You can ignore this. It happens when Docker Desktop was installed from Docker's website rather than with Homebrew, and `open -a Docker` still starts it.

Install nvm with its install script, not with Homebrew, because the nvm maintainers do not support the Homebrew package. If nvm is already installed, the script updates it.

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
```

Open a new terminal afterwards so that the `nvm` command is available.

Install Azure Functions Core Tools v4 from Microsoft's Homebrew tap. Homebrew only installs formulae from taps you have trusted, so trust the tap first:

```sh
brew tap azure/functions
brew trust azure/functions
brew install azure-functions-core-tools@4
```

Functions Core Tools takes about 1.6 GB of disk space, and Docker Desktop needs several GB more for the images. Check that you have at least 10 GB free before you start.

On Apple Silicon, the PostGIS image is only published for Intel (amd64) processors. Docker Desktop runs it under emulation, which `docker/infrastructure.yml` asks for. It is slower to start but works the same.

### Linux and WSL

On Windows, first install WSL 2 with Ubuntu by running this in PowerShell as an administrator:

```powershell
wsl --install -d Ubuntu-24.04
```

Then install [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/) and turn on **Settings > Resources > WSL integration** for your Ubuntu distribution. Run every other command in this guide in the Ubuntu terminal, and clone the repository into your WSL home directory (for example `~/projects`), not under `/mnt/c`. Files under `/mnt/c` are slow to read from WSL and do not support Linux file permissions.

On Ubuntu or Debian, install Docker Engine and the Compose plugin. Skip this on WSL if you use Docker Desktop.

```sh
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Log out and back in so that you can run `docker` without `sudo`. The script at `get.docker.com` is Docker's own installer for development machines. For other distributions, or to install Docker Engine step by step, see [Install Docker Engine](https://docs.docker.com/engine/install/).

Install nvm:

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
```

Open a new terminal afterwards so that the `nvm` command is available.

Install Azure Functions Core Tools v4 from the Microsoft package repository. On Debian, replace `ubuntu` with `debian` in the first URL.

```sh
curl -sSLO https://packages.microsoft.com/config/ubuntu/$(lsb_release -rs)/packages-microsoft-prod.deb
sudo dpkg -i packages-microsoft-prod.deb
rm packages-microsoft-prod.deb
sudo apt-get update
sudo apt-get install -y azure-functions-core-tools-4
```

### Check the tools

```sh
docker --version
docker compose version
nvm --version
func --version
```

## 2. Clone and configure

Clone the repository, install and use the Node.js version in `.nvmrc`, then install the dependencies and create your local settings files:

```sh
git clone https://github.com/DEFRA/bng-service-migration.git biodiversity-net-gain-service
cd biodiversity-net-gain-service
nvm install
nvm use
npm i
npm run local:install
```

`npm i` also installs the node modules of every package in `packages/`, using lerna. It prints warnings that you can ignore: deprecated packages, moderate vulnerabilities, install scripts not covered by `allowScripts`, and lerna's "Dependency cycles detected".

lerna also changes the `package-lock.json` file in several of the packages, because it removes the entries for the packages it links together. Do not commit these changes. Discard them with:

```sh
git restore 'packages/*/package-lock.json'
```

`npm run local:install` creates these files from the templates in [docker/azure-services](../docker/azure-services). Git ignores all of them.

| File | Contains |
|------|----------|
| `packages/azure-functions/local.settings.json` | Settings for the functions |
| `docker/secrets/DATABASE_VERSION_CONTROL_ENV` | Database settings for the migrations |
| `docker/secrets/POSTGRES_PASSWORD` | The password for the PostGIS container, copied from `DATABASE_VERSION_CONTROL_ENV` |
| `docker/secrets/WEBAPP_ENV` | Settings for the webapp |
| `.jest-with-debug/.env` | Settings for debugging unit tests |

The webapp settings sign you in with a mock of Defra ID, the government sign-in service, and switch on every journey. You do not need any real credentials, so you can ignore the message "Please populate mandatory secrets before use" that `npm run local:install` prints.

`npm run local:install` never overwrites a file that already exists. To pick up changes to a template, delete the file you created from it and run the command again. If your `docker/secrets/WEBAPP_ENV` already existed and does not contain `DEFRA_ID_MOCK="true"`, do this now to get the mock sign-in and the extra journeys:

```sh
rm docker/secrets/WEBAPP_ENV
npm run local:install
```

## 3. Add the host names

The settings files reach Redis, PostGIS and Azurite by their container names, so those names must point at your own machine.

On macOS and Linux:

```sh
printf '127.0.0.1 azurite\n127.0.0.1 postgis\n127.0.0.1 redis\n' | sudo tee -a /etc/hosts
```

On WSL, add the same three lines to the Windows hosts file instead, editing `C:\Windows\System32\drivers\etc\hosts` as an administrator. WSL copies the Windows hosts file into `/etc/hosts` each time it starts, which overwrites any changes made to `/etc/hosts` directly. Restart WSL with `wsl --shutdown` in PowerShell to pick up the change.

On Linux and WSL only, let the PostGIS container write to its data directory. It runs as the `postgres` user, which has the user ID 70. macOS does not need this.

```sh
mkdir -p docker/volumes/postgis
sudo chown 70:70 docker/volumes/postgis
```

## 4. Start Redis, PostGIS and Azurite

From the root of the repository:

```sh
npm run docker:start-infrastructure
```

This starts the three containers, waits 60 seconds for them to be ready, then creates the blob containers and queues in Azurite (`npm run bootstrap-azurite`).

The Azurite setup only prints warnings and errors, so when it works it prints nothing after the two "Connection to localhost port … succeeded!" lines. To see what it did, run it again with `LOG_LEVEL=info npm run bootstrap-azurite`. It does not change anything that already exists.

Azurite keeps nothing between restarts. If you restart the Azurite container on its own, run `npm run bootstrap-azurite` again.

## 5. Run the database migrations

The first time, and whenever you pull new migrations:

```sh
cd packages/database-version-control
npm run local:cli-up
cd ../..
```

## 6. Start the functions

In a new terminal, from the root of the repository:

```sh
nvm use
cd packages/azure-functions
func start
```

A new terminal starts with nvm's default Node.js version, which may not be the one in `.nvmrc`. `nvm use` switches to the right one.

The functions listen on port 7071. You can ignore the warning about version 3.x of the extension bundle.

## 7. Start the webapp

In another new terminal, from the root of the repository:

```sh
nvm use
cd packages/webapp
npm run local:start
```

The webapp listens on port 3000. Run it as a local process like this, not in its container (`npm run docker:start-services`), because it calls the functions at `localhost:7071`. Inside a container, `localhost` is the container itself.

## 8. Sign in

Browse to <http://localhost:3000/signin>. The mock signs you in as "John Smith" without asking for a password.

## Run the acceptance tests

The acceptance tests are in a separate repository, [bng-acceptance-tests-migration](https://github.com/DEFRA/bng-acceptance-tests-migration). They drive Chrome against the webapp at `http://localhost:3000`, so start the service first as described above.

### Install Chrome

On macOS:

```sh
brew install --cask google-chrome
```

Skip this if Chrome is already installed. If you run it anyway, it stops with `Error: google-chrome: It seems there is already an App at '/Applications/Google Chrome.app'`, which you can ignore.

On Ubuntu, Debian or WSL (Intel and AMD processors):

```sh
curl -sSLO https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt-get install -y ./google-chrome-stable_current_amd64.deb
rm google-chrome-stable_current_amd64.deb
```

### Add the test values to the webapp settings

The tests expect some values that the service does not use by default. From the root of this repository:

```sh
cat >> docker/secrets/WEBAPP_ENV <<'EOF'

# Acceptance tests
export BACKEND_API_MOCK_BGS_FOR_ACCEPTANCE="BGS-DoNot-Use-007"
export BACS_SORT_CODE="607080"
export BACS_ACCOUNT_NUMBER="10026630"
export BACS_SWIFT_CODE="NWBKGB2L"
EOF
```

* `BACKEND_API_MOCK_BGS_FOR_ACCEPTANCE` makes the webapp accept the gain site number `BGS-DoNot-Use-007` without calling Natural England's gain site API.
* The `BACS_` values are the bank details shown on the confirmation pages, which the tests check.

Stop the webapp with Ctrl+C and start it again with `npm run local:start` to pick up the new values.

### Run the tests

From the root of this repository, clone the tests next to it rather than inside it, then run them:

```sh
cd ..
git clone https://github.com/DEFRA/bng-acceptance-tests-migration.git biodiversity-net-gain-service-acceptance-tests
cd biodiversity-net-gain-service-acceptance-tests
npm i
npm run e2e
```

`npm run smoke` and `npm run regression` run the other sets of tests. See the README in that repository for the tags.

## Stop and restart

Stop the functions and the webapp with Ctrl+C in their terminals. Then stop the containers:

```sh
npm run docker:stop-infrastructure
```

PostGIS keeps its data in `docker/volumes/postgis`, so you do not need to run the migrations again after a restart. Azurite loses everything, and `npm run docker:start-infrastructure` sets it up again.

To start again, repeat steps 4, 6 and 7.

## Optional: install the detect-secrets git hook

[detect-secrets](https://github.com/Yelp/detect-secrets) runs before each commit and stops you committing anything that looks like a secret. It needs Python 3 with the `venv` module. On Ubuntu or Debian, install that first with `sudo apt-get install -y python3-venv`. Then, from the root of the repository:

```sh
npm run install-detect-secrets
```

This creates a Python virtual environment in `~/Software/python/virtual-envs/bng` and installs the git hook in this repository.

## Troubleshooting

### Port 6379 or 5432 is already in use

A copy of Redis or Postgres is already running on your machine. Find it with `lsof -nP -iTCP:6379 -sTCP:LISTEN` (or `:5432`) and stop it. For example, if you installed Redis with Homebrew, run `brew services stop redis`.

### PostGIS fails to start with a permissions error

On Linux and WSL, `docker/volumes/postgis` must belong to user ID 70. Run the `chown` command in [step 3](#3-add-the-host-names).

### The migrations fail with "password authentication failed"

PostGIS sets its password the first time it starts, from `docker/secrets/POSTGRES_PASSWORD`. Changing the secret afterwards has no effect. If the password in `docker/secrets/DATABASE_VERSION_CONTROL_ENV` has changed since then, delete the local database and start again. This deletes all local data.

```sh
npm run docker:stop-infrastructure
rm -rf docker/volumes/postgis
```

Then repeat steps 3 (the `chown` command, on Linux and WSL only), 4 and 5.

### The webapp fails to start with an MSAL error

The Defra ID settings in `docker/secrets/WEBAPP_ENV` are empty. The file was probably created from an older template. Delete it and run `npm run local:install` again, as described in [step 2](#2-clone-and-configure).

### Uploads fail, or the functions report a missing container or queue

Azurite has been restarted and has lost its blob containers and queues. Run `npm run bootstrap-azurite`.

### The webapp or the functions cannot reach azurite, postgis or redis

The host names are missing. Check that `ping -c 1 azurite` reaches 127.0.0.1, and repeat [step 3](#3-add-the-host-names) if not.
