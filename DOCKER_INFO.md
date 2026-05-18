# Docker Mock Server — Setup & CI/CD Guide

## Overview

The mock server runs via Docker Compose with two containers:

- **`fims-mockserver`** — MockServer 5.15.0, listens on port 1080
- **`fims-mock-initializer`** — Alpine container that waits for the server to be ready, loads all 11 expectation files, then exits

---

## How It Works

```
docker compose up -d
       │
       ├── fims-mockserver starts (JRE distroless image, port 1080)
       │
       └── fims-mock-initializer starts
               │
               ├── installs curl + jq
               ├── polls PUT /mockserver/status until 200 OK
               ├── loads each expectations/*.json via PUT /mockserver/expectation
               └── exits 0 (success) or 1 (any expectation failed to load)
```

Expectations are loaded with a priority system:

- **Priority 10** — specific sentinel-based rules (error scenarios, edge cases)
- **Priority 8** — secondary overrides where applicable
- **Priority 0** — OpenAPI spec fallback (success path, matched last)

---

## Starting and Stopping

```bash
# Start
docker compose up -d

# Stop and remove containers
docker compose down

# View initializer output (confirm all expectations loaded)
docker logs fims-mock-initializer

# View server logs
docker logs fims-mockserver
```

---

## Adding or Editing Expectations

### Quick one-off edit (dev only)

Push a single updated file directly to the running server:

```bash
curl -s -X PUT http://localhost:1080/mockserver/expectation \
  -H "Content-Type: application/json" \
  -d @expectations/I0057_expectations.json
```

### Full reload after multiple edits

Reset the server and re-run the load script:

```bash
# Reset all expectations
curl -s -X PUT http://localhost:1080/mockserver/reset

# Re-run the initializer
docker compose run --rm mock-initializer
```

### Clean restart (recommended after structural changes)

```bash
docker compose down && docker compose up -d
```

---

## CI/CD — Recommended Approach

### Why the current setup is CI/CD-ready

The `load-mocks.sh` + initializer container pattern is the best fit for pipelines because:

| Concern | How it's handled |
|---|---|
| **Deterministic state** | `docker compose down && up` gives a clean slate every run |
| **Readiness signal** | Initializer exit code 0 = server ready, all mocks loaded |
| **Failure detection** | Initializer exit code 1 = at least one expectation failed — pipeline fails fast |
| **Version control** | One file per integration = clean, reviewable diffs in PRs |
| **No manual steps** | Fully automated from `docker compose up` to teardown |

### Why other options were ruled out

| Option | Why not for CI/CD |
|---|---|
| `initializationJsonPath` (startup-only) | No signal that loading is complete — tests can fire before mocks are ready |
| `watchInitializationJson` | File-watching is meaningless in a pipeline; triggers a full reset mid-run if files change, which can interfere with runtime expectations |
| Direct API PUT | Requires server to already be running; adds extra orchestration steps and failure points |

### Pipeline pattern

```yaml
# GitHub Actions / GitLab CI example

- name: Start mock server
  run: docker compose up -d

- name: Wait for mocks to load
  run: |
    docker wait fims-mock-initializer
    [ "$(docker inspect fims-mock-initializer --format '{{.State.ExitCode}}')" = "0" ]

- name: Run integration tests
  run: <your test command>

- name: Teardown
  if: always()
  run: docker compose down
```

`docker wait` blocks until the initializer container exits, giving the pipeline a clean, reliable readiness gate with no polling required.

---

## Technical Notes

### Healthcheck

The MockServer image (`mockserver/mockserver:5.15.0`) is based on a distroless JRE — it has no shell (`/bin/sh`), no `wget`, and no `curl`. Docker's built-in `CMD-SHELL` healthcheck cannot be used. The compose file sets `healthcheck: test: ["NONE"]` and delegates readiness detection to the initializer's polling loop instead.

### Status endpoint

MockServer's status endpoint requires `PUT`, not `GET`:

```bash
# Correct
curl -X PUT http://localhost:1080/mockserver/status

# Wrong — returns 404
curl http://localhost:1080/mockserver/status
```

### Expectation files

All expectation files live in `expectations/` and follow the naming convention `{INTEGRATION_ID}_expectations.json`. Each file is a JSON array of MockServer expectation objects and is loaded atomically in a single `PUT /mockserver/expectation` call.
