# MockServer curl Commands

Base URL: `http://localhost:1080`

All expectations use priority routing:
- Specific overrides (error scenarios) → priority 10 (matched first)
- OpenAPI success fallback → priority 0 (matched last)

---

## I0057 — Accounting Line Validation  `GET /AccountingLine`

### 200 S — Success (any valid ACCS fields)
```bash
curl --location 'http://localhost:1080/AccountingLine?fund=2760110BDR&budgetPeriod=2024' \
--header 'Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0.'
```

### 200 E — Business validation error (sentinel: `fund=INVALID*`)
```bash
curl -s "http://localhost:1080/AccountingLine?fund=INVALID*"
```

### 400 — Bad Request (sentinel: `fund=TOOLONGVALUE12345`)
```bash
curl -s "http://localhost:1080/AccountingLine?fund=TOOLONGVALUE12345"
```

### 401 — Unauthorized (sentinel: `Authorization: Bearer invalid-token`)
```bash
curl -s -H "Authorization: Bearer invalid-token" "http://localhost:1080/AccountingLine?fund=2760110BDR"
```

### 403 — Forbidden (sentinel: `Authorization: Bearer forbidden-token`)
```bash
curl -s -H "Authorization: Bearer forbidden-token" "http://localhost:1080/AccountingLine?fund=2760110BDR"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/AccountingLine/unknown"
```

### 500 — Internal Server Error (sentinel: `fund=ERROR500`)
```bash
curl -s "http://localhost:1080/AccountingLine?fund=ERROR500"
```

---

## I0060 — Allocation Lookup  `GET /LookUpforAllocatedBudget`

### 200 S — Success
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=2760110BDR&budgetPeriod=2024" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No data found (sentinel: `fund=NOTFOUND`)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=NOTFOUND"
```

### 400 — Bad Request (sentinel: `fund=TOOLONGVALUE123`)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=TOOLONGVALUE123" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" "http://localhost:1080/LookUpforAllocatedBudget?fund=2760110BDR"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" "http://localhost:1080/LookUpforAllocatedBudget?fund=2760110BDR"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget/unknown"
```

### 429 — Too Many Requests (sentinel: `fund=RATELIMIT`)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=RATELIMIT"
```

### 500 — Internal Server Error (sentinel: `fund=ERROR500`)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=ERROR500"
```

### 503 — Service Unavailable (sentinel: `fund=MAINTAIN503`)
```bash
curl -s "http://localhost:1080/LookUpforAllocatedBudget?fund=MAINTAIN503"
```

---

## I0061 — Budget Allocation  `POST /CreateAmendAllocations`

### 200 — Success (any valid body)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0." \
  -d '{
    "createBudgetDocumentRequest": {
      "headerData": {"headerText": "Test allocation", "receiverFund": "2760110BDR"},
      "senderItemData": [{"itemNum": "000001", "totalAmount": "5000.00"}],
      "receiverItemData": [{"itemNum": "000001", "fundsCtr": "FEMAHQ0001", "cmmtItem": "491000", "funcArea": "BSEM-DRF-000000", "totalAmount": "5000.00"}]
    }
  }'
```

### 201 — Created (sentinel: `headerText=NEW-ALLOCATION-201`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0." \
  -d '{
    "createBudgetDocumentRequest": {
      "headerData": {"headerText": "NEW-ALLOCATION-201", "receiverFund": "2760110BDR"},
      "senderItemData": [{"itemNum": "000001", "totalAmount": "1000.00"}],
      "receiverItemData": [{"itemNum": "000001", "fundsCtr": "FEMAHQ0001", "cmmtItem": "491000", "funcArea": "BSEM", "totalAmount": "1000.00"}]
    }
  }'
```

### 400 — Bad Request (sentinel: `headerText=INVALID-REQUEST-400`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -d '{"createBudgetDocumentRequest": {"headerData": {"headerText": "INVALID-REQUEST-400"}}}'
```

### 401 — Unauthorized
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer invalid-token" \
  -d '{}'
```

### 403 — Forbidden
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer forbidden-token" \
  -d '{}'
```

### 404 — Not Found (wrong path)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations/unknown \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 409 — Conflict (sentinel: `headerText=DUPLICATE-CONFLICT-409`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -d '{"createBudgetDocumentRequest": {"headerData": {"headerText": "DUPLICATE-CONFLICT-409"}}}'
```

### 415 — Unsupported Media Type
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/xml" \
  -d '<xml/>'
```

### 429 — Too Many Requests (sentinel: `headerText=RATE-LIMIT-429`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -d '{"createBudgetDocumentRequest": {"headerData": {"headerText": "RATE-LIMIT-429"}}}'
```

### 500 — Internal Server Error (sentinel: `headerText=ERROR-500`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -d '{"createBudgetDocumentRequest": {"headerData": {"headerText": "ERROR-500"}}}'
```

### 503 — Service Unavailable (sentinel: `headerText=MAINTENANCE-503`)
```bash
curl -s -X POST http://localhost:1080/CreateAmendAllocations \
  -H "Content-Type: application/json" \
  -d '{"createBudgetDocumentRequest": {"headerData": {"headerText": "MAINTENANCE-503"}}}'
```

---

## I0063 — Amend/Create Obligation  `POST /http/amend_create_obligation_odata`

### 201 — Created (any valid body)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0." \
  -d '{
    "EarmarkedFundsDocument": {
      "EarmarkedFundsDocument_Type": [{
        "EarmarkedFundsDocumentType": "FG",
        "EarmarkedFundsDocReference": "FEMAGO-2024-REF-001",
        "EarmarkedFundsHeaderText": "MT",
        "to_EarmarkedFundsDocumentItem": {
          "EarmarkedFundsDocumentItem_Type": [{
            "EarmarkedFundsDocumentItem": "001",
            "Supplier": "VENDOR0001",
            "EmrkdFndsAmountInTransCrcy": "500000.00"
          }]
        }
      }]
    }
  }'
```

### 400 — Bad Request (sentinel: `EarmarkedFundsDocReference=INVALID-REQUEST-400`)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -d '{"EarmarkedFundsDocument": {"EarmarkedFundsDocument_Type": [{"EarmarkedFundsDocReference": "INVALID-REQUEST-400"}]}}'
```

### 401 — Unauthorized
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer invalid-token" \
  -d '{}'
```

### 403 — Forbidden
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer forbidden-token" \
  -d '{}'
```

### 404 — Not Found (wrong path)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata/unknown \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 409 — Conflict (sentinel: `EarmarkedFundsDocReference=DUPLICATE-CONFLICT-409`)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -d '{"EarmarkedFundsDocument": {"EarmarkedFundsDocument_Type": [{"EarmarkedFundsDocReference": "DUPLICATE-CONFLICT-409"}]}}'
```

### 415 — Unsupported Media Type
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/xml" \
  -d '<xml/>'
```

### 429 — Too Many Requests (sentinel: `EarmarkedFundsDocReference=RATE-LIMIT-429`)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -d '{"EarmarkedFundsDocument": {"EarmarkedFundsDocument_Type": [{"EarmarkedFundsDocReference": "RATE-LIMIT-429"}]}}'
```

### 500 — Internal Server Error (sentinel: `EarmarkedFundsDocReference=ERROR-500`)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -d '{"EarmarkedFundsDocument": {"EarmarkedFundsDocument_Type": [{"EarmarkedFundsDocReference": "ERROR-500"}]}}'
```

### 503 — Service Unavailable (sentinel: `EarmarkedFundsDocReference=MAINTENANCE-503`)
```bash
curl -s -X POST http://localhost:1080/http/amend_create_obligation_odata \
  -H "Content-Type: application/json" \
  -d '{"EarmarkedFundsDocument": {"EarmarkedFundsDocument_Type": [{"EarmarkedFundsDocReference": "MAINTENANCE-503"}]}}'
```

---

## I0064 — Commitment Lookup  `GET /CommitmentLookUp`

> `referenceDocumentNumber` is required and must be numeric only.

### 200 S — Success
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=4500000042" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No data found (sentinel: `referenceDocumentNumber=0000000000`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=0000000000" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `referenceDocumentNumber=BADREQUEST`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=BADREQUEST"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=4500000042"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=4500000042"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/CommitmentLookUp/unknown"
```

### 409 — Conflict (sentinel: `referenceDocumentNumber=9999999999`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=9999999999"
```

### 429 — Too Many Requests (sentinel: `referenceDocumentNumber=4294967295`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=4294967295"
```

### 500 — Internal Server Error (sentinel: `referenceDocumentNumber=5000000000`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=5000000000"
```

### 503 — Service Unavailable (sentinel: `referenceDocumentNumber=5030000000`)
```bash
curl -s "http://localhost:1080/CommitmentLookUp?referenceDocumentNumber=5030000000"
```

---

## I0068 — Vendor Invoice  `POST /CreateInvoices`

### 200 S — Success (any valid body)

> The response `referenceDocumentNumber` is dynamically echoed from the request — whatever value you send is returned in the response.
> `invoiceNumber` is a randomly generated 10-character alphanumeric value (e.g. `FBAC8F5950`) and is also reflected in the `return[].message` field.

```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0." \
  -d '{
    "invoiceRequest": {
      "documentType": "FG",
      "referenceDocumentNumber": "FEMAGO-INV-2024-001",
      "accountGL": [{
        "reservationDocument": "0100000042",
        "reservationDocumentItem": "001",
        "amountDocumentCurrencyGL": "500000.00"
      }]
    }
  }'
```

### 200 E — Business error (sentinel: `referenceDocumentNumber=FEMAGO-INV-ERROR`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0." \
  -d '{"invoiceRequest": {"documentType": "FG", "referenceDocumentNumber": "FEMAGO-INV-ERROR", "accountGL": [{"reservationDocument": "0100000099", "reservationDocumentItem": "001", "amountDocumentCurrencyGL": "75000.00"}]}}'
```

### 400 — Bad Request (sentinel: `referenceDocumentNumber=INVALID-REQUEST-400`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -d '{"invoiceRequest": {"referenceDocumentNumber": "INVALID-REQUEST-400"}}'
```

### 401 — Unauthorized
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer invalid-token" \
  -d '{}'
```

### 403 — Forbidden
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer forbidden-token" \
  -d '{}'
```

### 404 — Not Found (wrong path)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices/unknown \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 409 — Conflict (sentinel: `referenceDocumentNumber=DUPLICATE-CONFLICT-409`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -d '{"invoiceRequest": {"referenceDocumentNumber": "DUPLICATE-CONFLICT-409"}}'
```

### 415 — Unsupported Media Type
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/xml" \
  -d '<xml/>'
```

### 429 — Too Many Requests (sentinel: `referenceDocumentNumber=RATE-LIMIT-429`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -d '{"invoiceRequest": {"referenceDocumentNumber": "RATE-LIMIT-429"}}'
```

### 500 — Internal Server Error (sentinel: `referenceDocumentNumber=ERROR-500`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -d '{"invoiceRequest": {"referenceDocumentNumber": "ERROR-500"}}'
```

### 503 — Service Unavailable (sentinel: `referenceDocumentNumber=MAINTENANCE-503`)
```bash
curl -s -X POST http://localhost:1080/CreateInvoices \
  -H "Content-Type: application/json" \
  -d '{"invoiceRequest": {"referenceDocumentNumber": "MAINTENANCE-503"}}'
```

---

## I0072 — Invoice Status  `GET /InvoiceStatus`

> `documentType` is required (max 2 chars, e.g., `FG` or `IA`).

### 200 S — Success
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG"
-H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No records (sentinel: `referenceNumber=NOTFOUND`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=NOTFOUND" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 M — Max records exceeded (sentinel: `referenceNumber=MAXRECORDS`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=MAXRECORDS" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `documentType=INVALID`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=INVALID"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/InvoiceStatus?documentType=FG"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/InvoiceStatus?documentType=FG"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/InvoiceStatus/unknown"
```

### 409 — Conflict (sentinel: `referenceNumber=CONFLICT-409`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=CONFLICT-409"
```

### 429 — Too Many Requests (sentinel: `referenceNumber=RATE-LIMIT-429`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=RATE-LIMIT-429"
```

### 500 — Internal Server Error (sentinel: `referenceNumber=ERROR-500`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=ERROR-500"
```

### 503 — Service Unavailable (sentinel: `referenceNumber=MAINTENANCE-503`)
```bash
curl -s "http://localhost:1080/InvoiceStatus?documentType=FG&referenceNumber=MAINTENANCE-503"
```

---

## I0073 — Obligation Lookup  `GET /http/ObligationlookUp`

### 200 S — Success
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?referenceDocumentNumber=4500000042" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No data found (sentinel: `reference=NOTFOUND`)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?reference=NOTFOUND" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `referenceDocumentNumber=TOOLONGVALUE12345`)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?referenceDocumentNumber=TOOLONGVALUE12345"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/http/ObligationlookUp?referenceDocumentNumber=4500000042"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/http/ObligationlookUp?referenceDocumentNumber=4500000042"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp/unknown"
```

### 429 — Too Many Requests (sentinel: `reference=RATE-LIMIT-429`)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?reference=RATE-LIMIT-429"
```

### 500 — Internal Server Error (sentinel: `reference=ERROR-500`)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?reference=ERROR-500"
```

### 503 — Service Unavailable (sentinel: `reference=MAINTENANCE-503`)
```bash
curl -s "http://localhost:1080/http/ObligationlookUp?reference=MAINTENANCE-503"
```

---

## I0075 — Payment Status  `GET /PaymentStatus`

> `documentType` is required (max 2 chars).

### 200 S — Success
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No records (sentinel: `invoiceNumber=NOTFOUND`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=NOTFOUND" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 M — Max records exceeded (sentinel: `invoiceNumber=MAXRECORDS`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=MAXRECORDS" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `documentType=INVALID`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=INVALID"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/PaymentStatus?documentType=FG"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/PaymentStatus?documentType=FG"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/PaymentStatus/unknown"
```

### 409 — Conflict (sentinel: `invoiceNumber=CONFLICT409`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=CONFLICT409"
```

### 429 — Too Many Requests (sentinel: `invoiceNumber=RATELIMIT`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=RATELIMIT"
```

### 500 — Internal Server Error (sentinel: `invoiceNumber=ERROR500`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=ERROR500"
```

### 503 — Service Unavailable (sentinel: `invoiceNumber=MAINTAIN503`)
```bash
curl -s "http://localhost:1080/PaymentStatus?documentType=FG&invoiceNumber=MAINTAIN503"
```

---

## I0076 — Recoupment Collection Status  `GET /RecoupmentCollectionStatus`

> `documentType` is required (max 2 chars).

### 200 S — Success
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — No records (sentinel: `referenceDocumentNumber=NOTFOUND`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=NOTFOUND" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 M — Max records exceeded (sentinel: `referenceDocumentNumber=MAXRECORDS`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=MAXRECORDS" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `documentType=INVALID`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=INVALID"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus/unknown"
```

### 409 — Conflict (sentinel: `referenceDocumentNumber=CONFLICT-409`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=CONFLICT-409"
```

### 429 — Too Many Requests (sentinel: `referenceDocumentNumber=RATE-LIMIT-429`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=RATE-LIMIT-429"
```

### 500 — Internal Server Error (sentinel: `referenceDocumentNumber=ERROR-500`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=ERROR-500"
```

### 503 — Service Unavailable (sentinel: `referenceDocumentNumber=MAINTENANCE-503`)
```bash
curl -s "http://localhost:1080/RecoupmentCollectionStatus?documentType=FG&referenceDocumentNumber=MAINTENANCE-503"
```

---

## I0077 — Vendor Validation  `GET /VendorValidation`

> `uniqueEntityId` is required (alphanumeric, max 12 chars).

### 200 S — Success
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=ABC123DEF456" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — Vendor not found (sentinel: `uniqueEntityId=NOTFOUND00001`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=NOTFOUND00001" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 200 E — EFT indicator not found (sentinel: `eftIndicator=NOEFT`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=ABC123DEF456&eftIndicator=NOEFT" -H "Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0."
```

### 400 — Bad Request (sentinel: `uniqueEntityId=INVALID--BAD!!`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=INVALID--BAD!!"
```

### 401 — Unauthorized
```bash
curl -s -H "Authorization: Bearer invalid-token" \
  "http://localhost:1080/VendorValidation?uniqueEntityId=ABC123DEF456"
```

### 403 — Forbidden
```bash
curl -s -H "Authorization: Bearer forbidden-token" \
  "http://localhost:1080/VendorValidation?uniqueEntityId=ABC123DEF456"
```

### 404 — Not Found (wrong path)
```bash
curl -s "http://localhost:1080/VendorValidation/unknown"
```

### 409 — Conflict (sentinel: `uniqueEntityId=CONFLICT0001`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=CONFLICT0001"
```

### 429 — Too Many Requests (sentinel: `uniqueEntityId=RATELIMIT001`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=RATELIMIT001"
```

### 500 — Internal Server Error (sentinel: `uniqueEntityId=ERROR500XXXX`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=ERROR500XXXX"
```

### 503 — Service Unavailable (sentinel: `uniqueEntityId=MAINTAIN0503`)
```bash
curl -s "http://localhost:1080/VendorValidation?uniqueEntityId=MAINTAIN0503"
```
