#!/bin/sh

# Installs Azure Functions Core Tools v4 from the Microsoft package repository, plus netcat and python3-venv.
# Works on amd64 and arm64 (Apple Silicon) hosts.
set -e

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl lsb-release
curl -sSLO https://packages.microsoft.com/config/debian/$(lsb_release -rs | cut -d'.' -f 1)/packages-microsoft-prod.deb
dpkg -i packages-microsoft-prod.deb
rm packages-microsoft-prod.deb
apt-get update -y
apt-get install -y azure-functions-core-tools-4 netcat-openbsd python3-venv
apt-get clean
rm -rf /var/lib/apt/lists/*
