---
scope: project
---

# Development setup

## Prerequisites

All project commands run on a Linux **development host**: the system that
stores the repository and runs Git, Node.js, npm and Docker for it. Two kinds
of development host are supported:

| Development host | Typical use | Docker setup |
| --- | --- | --- |
| WSL 2 on Windows | Local Windows workstation | Docker Desktop with WSL integration, or Docker Engine inside the WSL distribution |
| Ubuntu or Debian | Local Linux workstation, or a remote machine (server, virtual machine or cloud instance) reached over SSH | Docker Engine from Docker's package repository |

Every development host needs:

- the repository in the host's Linux file system (in WSL, not under
  `/mnt/<drive>`);
- Git;
- Docker Engine and the Docker Compose plugin, usable by the developer without
  `sudo`;
- Node.js and npm at the minimums of the [version matrix](versions.md).

PHP, Composer and WP-CLI are not needed on the host; they run in pinned
containers (see [containers](#containers-for-php-tools)).

### WSL 2 on Windows

Use one of Docker's official setups:

- With Docker Desktop, enable its
  [WSL 2 backend and the integration for the development distribution](https://docs.docker.com/desktop/features/wsl/).
- With Docker Engine inside the WSL distribution, follow Docker's
  [post-installation steps for non-root access](https://docs.docker.com/engine/install/linux-postinstall/).

Run all project commands in the WSL distribution, never with Windows
installations of Git, Node.js or npm (see [IDE setup](#ide-setup)).

### Ubuntu or Debian

These steps apply to a local Linux workstation and to a remote development
host. On a remote host, perform them in an SSH session on that host;
[remote development](#remote-development) describes the additional steps.

1. Install Docker Engine and the Compose plugin from Docker's package
   repository, following Docker's guide for
   [Ubuntu](https://docs.docker.com/engine/install/ubuntu/) or
   [Debian](https://docs.docker.com/engine/install/debian/).
2. Follow Docker's
   [post-installation steps for non-root access](https://docs.docker.com/engine/install/linux-postinstall/).
   The new membership in the `docker` group applies to new login sessions only;
   log out and in again, or open a new SSH session.
3. Install Node.js and npm at the minimums of the
   [version matrix](versions.md). The `nodejs` packages of Ubuntu and Debian
   can be older; check their version before using them. Otherwise install a
   release from [nodejs.org](https://nodejs.org/en/download) or through a
   Node.js version manager. Login shells, non-interactive SSH commands and IDE
   remote sessions must all find the same `node` and `npm`.
4. Install Git, for example with `sudo apt install git`.

Installing system packages needs administrative rights; the project commands
afterwards do not. Use an Ubuntu or Debian release that its distribution and
Docker Engine still support.

### Docker permissions

Membership in the `docker` group grants root-level privileges. Follow Docker's
security guidance and do not make the Docker socket world-writable.

### Verify the prerequisites

Run in a shell on the development host (the WSL shell, a local Linux terminal or
an SSH session on the remote host):

```bash
git --version
docker --version
docker compose version
docker ps
node --version
npm --version
```

| Check | Required result |
| --- | --- |
| `git --version` | Git reports a version |
| `docker --version` | The Docker CLI reports a version |
| `docker compose version` | The Compose plugin reports a version |
| `docker ps` | Succeeds without `sudo` and without a permission error; an empty list is fine |
| `node --version` | At least the Node.js minimum of the [version matrix](versions.md) |
| `npm --version` | At least the npm minimum of the [version matrix](versions.md) |

The project declares no minimum Docker or Git version; use a maintained
release.

## Project dependencies

```bash
npm ci
npm run composer:install
```

`npm ci` recreates `node_modules/` exactly from `package-lock.json` and fails
when the lockfile and `package.json` disagree. Use it for setup and after
switching branches. Use `npm install` only to change a dependency on purpose;
see [dependency updates](../operations/maintenance.md#dependency-updates).
`npm run composer:install` creates `vendor/` from `composer.lock`.

Never edit `node_modules/`, `vendor/` or `build/`.

### Skipped install scripts

npm 11 runs the install scripts of dependencies only after they are approved,
and the project approves none. `npm ci` therefore lists packages whose scripts
were skipped; `npm install-scripts ls` shows them. This is expected:
`npm run check` and `npm run test:local` do not depend on them. Do not approve
scripts locally to silence the notice; an approval is a reviewed project
change.

### Containers for PHP tools

`scripts/composer.sh` runs Composer, and with it PHP lint, PHPUnit and the
coding standards, in a container of the Composer version in the
[version matrix](versions.md). Docker downloads the image on first use.

`scripts/i18n.sh` runs WP-CLI in a pinned container, because the generated
translation catalogs depend on the WP-CLI release. When changing that version,
regenerate the catalogs in the same change and confirm that two consecutive
runs of `npm run i18n:check` pass. The procedure for catalogs is in the
[workflow](workflow.md#translations).

`wp i18n make-pot` also needs WordPress's `block-i18n.json` and
`theme-i18n.json`. The script loads them from the GitHub mirror
[WordPress/wordpress-develop](https://github.com/WordPress/wordpress-develop),
because WP-CLI aborts when its own source, develop.svn.wordpress.org, does not
answer. If the mirror cannot be reached, WP-CLI downloads them itself.

## WordPress environments

No WordPress installation or configuration is needed on the host. The local
[`@wordpress/env`](https://developer.wordpress.org/block-editor/reference-guides/packages/packages-env/)
package provisions WordPress, its database and PHP in Docker and maps the
repository to `wp-content/plugins/<slug>`, with the slug from
`plugin.config.json`. On the first start it downloads the images and the
WordPress sources.

| Environment | URL | Started by | WordPress and PHP |
| --- | --- | --- | --- |
| Daily development | <http://localhost:8888> | `npm run env:start` | `.wp-env.json` |
| Integration | <http://localhost:8889> | `npm run test:local` or `npm run env:test:start` | `.wp-env.test.json` |
| Minimum | <http://localhost:8890> | `npm run test:minimum` or `npm run env:minimum:start` | `.wp-env.minimum.json` on the plugin's [minimum](versions.md#platform-minimum) |

The [version matrix](versions.md) lists the versions of each. Every start
activates the plugin, and `WP_DEBUG` and `SCRIPT_DEBUG` are on. The integration
and minimum environments also upgrade the site database to their WordPress
version, so a retained site keeps working after a version change, and install
and activate Plugin Check. The login is `admin` / `password` everywhere; use it
only for these disposable local sites.

All `env:*` scripts and both gates call wp-env through `scripts/wp-env.sh`,
which keeps its state in `.wp-env-home/` inside the project, so an environment
started by a gate can be inspected and stopped with the `env:*` scripts. Set
`WP_ENV_HOME` to use another directory. The gates stop their environment after
a successful run; see the [workflow](workflow.md#quality-gates).

| Command | Effect |
| --- | --- |
| `npm run env:start` | Start the daily site |
| `npm run env:status` | Show whether the containers run, and their ports |
| `npm run env:logs` | Print the current logs once |
| `npm run env:stop` | Stop the containers; the site database stays for the next start |
| `npm run env:reset` | Delete the content and settings of the site and restore a clean database |
| `npm run env:destroy` | After confirmation, remove containers, networks, volumes, images and generated files; the next start provisions again |
| `npm run env:test:start`, `npm run env:test:stop` | Start or stop the integration site |
| `npm run env:minimum:start`, `npm run env:minimum:stop` | Start or stop the minimum site |

`env:reset` and `env:destroy` discard local site data.

## Browser for manual testing

Open the daily site at <http://localhost:8888> in a normal desktop browser; no
Playwright installation is needed. On a remote development host, forward the
ports first ([remote development](#remote-development)).

The integration site at <http://localhost:8889> can be opened while it runs.
Reserve it for reproducing the automated environment or inspecting a failed
gate. Manual test procedures are in the
[manual acceptance checks](../testing/manual-acceptance.md).

## Browser for automated testing

`npm run test:local` and `npm run test:minimum` start the Playwright browser
server in the official Docker image of the Playwright version in
`package.json`, and remove the container when they end. No browser is needed on
the development host, on the Windows host of a WSL setup or on the local
machine of a remote setup.

To run Playwright directly on the development host instead, install Chromium
and its system libraries:

```bash
npx playwright install chromium
npx playwright install-deps chromium
```

The second command may ask for administrative rights. It supports the Linux
distributions that Playwright supports, including current Ubuntu and Debian
releases. Then start the integration site and pass its URL:

```bash
npm run env:test:start
WP_E2E_BASE_URL=http://localhost:8889 npm run test:browser
```

This builds the production assets and runs every Playwright suite in headless
Chromium. Without `WP_E2E_BASE_URL`, the WordPress E2E suite is skipped. To use
an existing Playwright server, set `PW_TEST_CONNECT_WS_ENDPOINT`.

## Remote development

In a remote setup, the development host is an Ubuntu or Debian machine reached
over SSH. The local machine runs only the SSH client, the IDE front end and a
desktop browser. Set up the remote host as described under
[Ubuntu or Debian](#ubuntu-or-debian).

### Repository and Git access

Clone the repository on the remote host and run every project command there.
Do not edit a local copy and synchronize files to the host. Configure the Git
identity on the remote host, and authenticate it for GitHub, for example with an
SSH key on the remote host or `gh auth login`. Never store tokens in the
repository.

### Opening the WordPress sites

wp-env configures each site with the address `http://localhost:<port>`, and
WordPress redirects other host names to it. Open the sites through SSH port
forwarding, so that the local browser reaches them as `localhost`:

```bash
ssh -L 8888:localhost:8888 -L 8889:localhost:8889 -L 8890:localhost:8890 <user>@<remote-host>
```

While the session is open, <http://localhost:8888> on the local machine shows
the daily site on the remote host. IDE remote extensions can forward the same
ports; in Visual Studio Code, use the **Ports** view of a Remote - SSH session.

To keep the forwarding, add a host entry to the SSH client configuration of the
local machine, for example `~/.ssh/config` (in WSL on a Windows workstation):

```text
Host <dev-host>
    HostName <dev-host-name-or-address>
    User <user>
    IdentityFile ~/.ssh/<private-key-file>
    IdentitiesOnly yes
    LocalForward 8888 localhost:8888
    LocalForward 8889 localhost:8889
    LocalForward 8890 localhost:8890
```

`ssh <dev-host>` then opens the session with all forwards. When the SSH client
runs in WSL 2, Windows reaches the forwarded ports as `localhost` too, so a
Windows browser can open the sites.

Without WSL, configure the same forwards in PuTTY under
**Connection → SSH → Tunnels**: for each port, enter it as **Source port** and
`localhost:<port>` as **Destination**, keep **Local**, select **Add**, and save
the session.

Use the same port number on both sides. SSH accepts a different local port,
but WordPress redirects every request to its configured address, which is then
not forwarded.

### Port exposure

Docker publishes the wp-env ports on all IPv4 and IPv6 addresses of the remote
host, and
[Docker's firewall rules take precedence over `ufw`](https://docs.docker.com/engine/network/packet-filtering-firewalls/).
Each environment publishes two ports: WordPress on 8888, 8889 or 8890, and its
MySQL database on a port that Docker chooses at random (for example 32768);
`docker ps` lists both.

The sites use the default login and show debug output, so neither port may be
reachable from other machines. When the remote host is reachable from other
machines, put a firewall in front of it, such as the hypervisor firewall, the
network firewall or the security group of the cloud provider. Allow only the
ports the host needs, for example SSH, and block all other incoming traffic. A
rule that blocks only ports 8888 to 8890 misses the database ports. Open the
sites only through the SSH port forwarding.

### Long-running commands

The gates run entirely on the remote host, including their Playwright
container, and need no port forwarding. A closed SSH connection ends the
commands started in it; run long commands such as `npm run test:local` in a
terminal multiplexer such as `tmux` when the connection may drop.

## IDE setup

Any IDE works if its version control, terminal, tasks and run configurations
run on the development host: in the WSL distribution of the repository, or on
the remote host. It must use Git, Node.js and npm of the development host.

Do not run project commands with Windows installations of Git, Node.js or npm
in a WSL setup, or with tools of the local machine in a remote setup. Mixing
them produces different paths, permissions, line endings and dependency
binaries.

- JetBrains IDEs can use
  [Git from WSL](https://www.jetbrains.com/help/idea/set-up-a-git-repository.html)
  and a [Node.js runtime from WSL](https://www.jetbrains.com/help/idea/developing-node-js-applications.html).
  For a remote host, use
  [JetBrains remote development](https://www.jetbrains.com/help/idea/remote-development-overview.html),
  which runs the IDE backend on that host.
- Visual Studio Code opens the repository through its
  [WSL support](https://code.visualstudio.com/docs/remote/wsl) or, for a remote
  host, through [Remote - SSH](https://code.visualstudio.com/docs/remote/ssh).
  Extensions, terminals and project commands then run on the development host.

Verify in the integrated terminal of the IDE:

```bash
command -v git
command -v node
command -v npm
node --version
npm --version
```

All three paths must be Linux paths on the development host, and the versions
must meet the [prerequisites](#prerequisites).

Mark `node_modules`, `vendor`, `build`, `dist`, `coverage` and `.wp-env-home`
as excluded directories where the IDE supports it. Formatting rules come from
`.editorconfig` and the project commands; the formatting settings of the IDE
are not authoritative.
