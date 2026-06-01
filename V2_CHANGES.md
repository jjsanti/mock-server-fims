# V2 Changes Summary

Changes required to migrate specs and expectations from v1 to v2.

---

## 1. Spec File Renames (`specs/v2/`)

All filenames were normalized — spaces replaced with underscores, dots in version numbers replaced with underscores:

- `"I0057 v1.2.8.yaml"` → `I0057_v1_2_8.yaml` (and so on for all 11 specs)

Required because `specUrlOrPayload` paths in expectations use filesystem URIs (`file:/opt/mockserver/specs/v2/...`) that cannot contain spaces.

---

## 2. Server URLs in Specs

All v2 specs had the production SAP BTP URL as their server entry. Changed to `http://localhost:1080` to match the mock server environment.

---

## 3. Response Bodies Updated in V2 Expectations

Two integrations had schema-breaking changes between v1 and v2:

### I0060 — Allocation Lookup
Success response restructured from a flat array to a nested envelope:

**v1:**
```json
{"AllocationLookupResponse": [...]}
```

**v2:**
```json
{
  "AllocationLookupResponse": {
    "Return": { "messageType": "S", "message": "Data found" },
    "Allocations": [...]
  }
}
```

### I0061 — Create/Amend Allocations
Several field renames and additions in the success response:

| Change | Detail |
|--------|--------|
| Renamed | `itemNum` → `lineItem` |
| Renamed | `totalAmount` → `amount` |
| Renamed | `measure` → `fundedProgram` |
| Removed | `budType`, `itemText` |
| Added | `documentType`, `postingDate`, `fiscalYear`, `returnMessages` |

---

## 4. `operationId` Removed from 3 Success Expectations

This was the cause of silent load failures. MockServer drops an expectation when `operationId` references a value that doesn't exist in the spec, while still returning HTTP 201 for the batch — giving no indication that the expectation was not registered.

The v2 specs for three integrations have no `operationId` defined on their operations:

| Expectation ID | `operationId` Removed |
|---|---|
| `I0077-success-200` | `vendorValidation` |
| `I0060-lookup-allocated-budget-success` | `getLookUpforAllocatedBudget` |
| `I0064-success-200` | `getCommitmentLookUp` |

The fix was to use `specUrlOrPayload` alone for matching. MockServer validates the request against the full spec without needing to pin to a specific operation.

**Before:**
```json
"httpRequest": {
  "specUrlOrPayload": "file:/opt/mockserver/specs/v2/I0060_v1_2_0.yaml",
  "operationId": "getLookUpforAllocatedBudget"
}
```

**After:**
```json
"httpRequest": {
  "specUrlOrPayload": "file:/opt/mockserver/specs/v2/I0060_v1_2_0.yaml"
}
```

---

## Key Lesson

If a priority-0 spec-based expectation silently goes missing after a successful load, the first thing to check is whether the `operationId` in the expectation actually exists in the referenced YAML spec.
