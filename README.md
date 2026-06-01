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
