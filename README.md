# agenzo-cli

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) ![node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)

> The command-line entry point to the Agenzo platform — the standard interface Agents use to call it.

**[CLI](#cli)** · **[Conventions](#conventions)** · **[Commands](#command-matrix)** · **[Authentication](#authentication)** · **[Getting started](#getting-started)** · **[For AI Agents](#for-ai-agents)**

`agenzo-cli` is the command-line tool for integrating with the Agenzo platform — the standard way developers and AI Agents manage the control plane: authentication, organizations, developers, API keys, and accounts.

## CLI

| CLI | Package | Version | Binary | Auth | Status |
|---|---|---|---|---|---|
| `admin-cli` | `@agenzo/admin-cli` | [![npm](https://img.shields.io/npm/v/@agenzo/admin-cli.svg)](https://www.npmjs.com/package/@agenzo/admin-cli) | `agenzo-admin-cli` | Bearer token | Implemented |

- **admin-cli** — control plane: `auth` / `config` / `orgs` / `developers` / `keys` / `accounts`.

## Conventions

- Output defaults to `--format table`; Agents and scripts pass `--format json` (or set `AGENZO_FORMAT=json`). In json mode stdout carries exactly one payload value — logs, prompts, and errors go to stderr.
- Every server-side write accepts `--idempotency-key` (caller-supplied; the CLI never auto-generates one). It is forwarded verbatim as the `Idempotency-Key` header.
- Secrets (Bearer tokens, the one-time API key) never touch stdout.
- Exit codes: `0` success · `1` business error (4xx) · `2` CLI below the required minimum version · `3` auth failure · `4` upstream / 5xx · `5` user cancel.

## Command matrix

### admin-cli (control plane / Bearer token)

| Noun | Verbs |
|---|---|
| `auth` | `login` / `logout` |
| `config` | `set-host` / `show` / `reset-host` |
| `orgs` | `get` / `list` / `switch` / `update` |
| `developers` | `create` / `list` / `get` / `update` |
| `keys` | `create` / `list` / `get` / `rotate` / `disable` |
| `accounts` | `get` |

`developers create` options:
- `--developer-name <name>` — developer name
- `--developer-email <email>` — developer email
- `--billing-mode <mode>` — `pay_per_call` (default) or `monthly_settlement`
- `--settlement-currency <code>` — ISO 4217 currency for the settlement account (e.g. `USD`, `CNY`). Only meaningful for `monthly_settlement`. Defaults to platform setting (`USD`) when omitted.
- `--idempotency-key <key>` — required for safe retry

## Authentication

`agenzo-admin-cli` authenticates with a Bearer token obtained via `auth login`. The Bearer token and the API keys minted by `keys create` are not interchangeable.

The default API host is `https://agent.agenzo.com` (production). To use the test environment, run `agenzo-admin-cli config set-host https://agent-testing.agenzo.com`.

## Getting started

Requires Node.js 22+. Install the CLI from npm:

```bash
npm install -g @agenzo/admin-cli
```

Then sign in, create a developer, and mint an API key:

```bash
agenzo-admin-cli auth login --email you@example.com               # sign in (magic link)
agenzo-admin-cli developers create --developer-name "my-bot" \
  --developer-email you@example.com \
  --billing-mode monthly_settlement \
  --settlement-currency CNY \
  --idempotency-key <key>
agenzo-admin-cli keys create --developer-id <dev_id> \
  --key-name "Prod Key" --idempotency-key <key>
# the one-time key is shown once — save it
```

See [SKILL.md](SKILL.md) and [doc/admin-cli.md](doc/admin-cli.md) for the full onboarding flow and every command.

## For AI Agents

Load [SKILL.md](SKILL.md) into the agent context. It covers the onboarding flow, the shared conventions, and links to the admin-cli guide:

- [doc/admin-cli.md](doc/admin-cli.md)

## CI gate

GitLab CI blocks on TypeScript errors, Vitest failures, workspace build failures, error-code contract drift, leaked secrets, and High/Critical npm vulnerabilities.

```bash
npm run type-check
npm test
npm run build
npm run check:error-codes
npm audit --audit-level=high
```

Dependency security fixes must commit the updated `package-lock.json` and pass the High/Critical audit gate. The cross-repository gate and temporary-exception register is maintained in [`agenzo-platform/docs/governance/ci-gates.md`](../agenzo-platform/docs/governance/ci-gates.md).