# FIMS Mock Server

A MockServer-based mock environment for FIMS financial integrations. Simulates 11 API endpoints with realistic success, error, and edge-case scenarios for local development and CI/CD integration testing.

## Integrations

| ID | Endpoint | Method |
|---|---|---|
| I0057 | `/AccountingLine` | GET |
| I0060 | `/LookUpforAllocatedBudget` | GET |
| I0061 | `/CreateAmendAllocations` | POST |
| I0063 | `/http/amend_create_obligation_odata` | POST |
| I0064 | `/CommitmentLookUp` | GET |
| I0068 | `/CreateInvoices` | POST |
| I0072 | `/InvoiceStatus` | GET |
| I0073 | `/http/ObligationlookUp` | GET |
| I0075 | `/PaymentStatus` | GET |
| I0076 | `/RecoupmentCollectionStatus` | GET |
| I0077 | `/VendorValidation` | GET |

## Quick Start

```bash
docker compose up -d
```

The server will be available at `http://localhost:1080` once the initializer exits successfully.

## Project Structure

```
.
├── expectations/       # MockServer expectation rules (one file per integration)
├── specs/              # OpenAPI specs (used as fallback matchers)
├── init/
│   └── load-mocks.sh  # Startup script that loads all expectations
├── curl-commands.md    # Sample curl commands for every scenario per integration
├── docker-compose.yml
└── DOCKER_INFO.md      # Docker setup details, CI/CD guidance, and technical notes
```

## Generating Expectations from a Spec

`scripts/generate_expectations.js` scaffolds a new expectations file from an OpenAPI spec. It produces sentinel-based error expectations (priority 10) and a spec-validated success fallback (priority 0) for each path/method.

**Setup (one-time):**

```bash
cd scripts && npm install
```

**Usage:**

```bash
# GET spec — auto-detects first required query param as sentinel discriminator
node scripts/generate_expectations.js specs/v2/I0060_v1_2_0.yaml --id I0060

# POST spec — override the sentinel field when auto-detection picks the wrong one
node scripts/generate_expectations.js specs/v2/I0068_v1_2_6.yaml --id I0068 \
  --sentinel-field invoiceRequest.referenceDocumentNumber

# POST spec with an array in the request body — use [] to mark array segments
node scripts/generate_expectations.js specs/v2/I0063_v1_3_2.yaml --id I0063 \
  --sentinel-field "EarmarkedFundsDocument.EarmarkedFundsDocument_Type[].EarmarkedFundsDocReference"

# Write output to a specific file
node scripts/generate_expectations.js specs/v2/I0060_v1_2_0.yaml --id I0060 \
  --out expectations/v2/I0060_expectations.json
```

**Options:**

| Flag | Description | Default |
|---|---|---|
| `--id` | Integration ID prefix used in expectation IDs (e.g. `I0060`) | Spec filename stem |
| `--sentinel-param` | Query param name to use as error sentinel (GET ops) | First required param |
| `--sentinel-field` | Dot-path to request body field for sentinels (POST/PUT ops) | First string leaf in schema |
| `--out` | Output file path | `<id>_expectations.json` next to the spec |

**After generating**, two things always need manual attention:
- **Success response bodies** — replace the `TODO` placeholders with realistic integration data
- **`200E` not-found body** — update to match the integration's actual business error envelope structure

## Documentation

See **[DOCKER_INFO.md](./DOCKER_INFO.md)** for:

- How the two-container setup works
- Adding and editing expectations
- CI/CD pipeline integration (recommended approach + pipeline example)
- Technical notes on the distroless image and MockServer quirks

See **[EXPECTATIONS_GUIDE.md](./EXPECTATIONS_GUIDE.md)** for:

- Expectation structure and the priority system
- Request matching patterns (path, query, body, headers, OpenAPI spec)
- Static vs Velocity template responses
- Template recipes: today's date, request body extraction, random alphanumeric IDs, conditionals
- The sentinel value convention used across all integrations
- Step-by-step instructions for adding a new expectation
