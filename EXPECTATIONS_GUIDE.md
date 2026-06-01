# MockServer Expectations Guide

How to write, structure, and customize expectation files for this project.

---

## What Is an Expectation?

An expectation is a rule that tells MockServer: _"when you receive a request matching X, respond with Y."_

Each expectations file is a **JSON array** of expectation objects loaded via `PUT /mockserver/expectation`. Every expectation has three required parts:

```json
{
  "id":          "unique-identifier",
  "priority":    10,
  "httpRequest": { ... },
  "httpResponse" or "httpResponseTemplate": { ... },
  "times":       { "unlimited": true }
}
```

---

## Priority System

Priority controls which rule wins when multiple expectations match the same request.

| Priority | Purpose |
|---|---|
| `10` | Sentinel-based overrides — error scenarios, edge cases matched first |
| `8` | Secondary overrides — e.g. alternate success variants |
| `0` | OpenAPI spec fallback — the default success path, matched last |

Rules at higher priority are evaluated first. If no high-priority rule matches, the request falls through to the OpenAPI fallback at priority 0.

---

## Request Matching

### Match by path and method

```json
"httpRequest": {
  "method": "POST",
  "path": "/CreateInvoices"
}
```

### Match by query parameter (GET endpoints)

```json
"httpRequest": {
  "method": "GET",
  "path": "/CommitmentLookUp",
  "queryStringParameters": {
    "referenceDocumentNumber": ["BADREQUEST"]
  }
}
```

### Match by request body field (sentinel pattern)

Use `ONLY_MATCHING_FIELDS` so only the sentinel field needs to match — other fields in the request are ignored.

```json
"httpRequest": {
  "method": "POST",
  "path": "/CreateInvoices",
  "body": {
    "type": "JSON",
    "json": {
      "invoiceRequest": {
        "referenceDocumentNumber": "DUPLICATE-CONFLICT-409"
      }
    },
    "matchType": "ONLY_MATCHING_FIELDS"
  }
}
```

### Match by header

```json
"httpRequest": {
  "method": "POST",
  "path": "/CreateInvoices",
  "headers": {
    "Authorization": ["Bearer invalid-token"]
  }
}
```

### Match by OpenAPI spec + operationId (fallback)

This validates the request against the spec before responding. Requests that fail spec validation are not matched.

```json
"httpRequest": {
  "specUrlOrPayload": "file:/opt/mockserver/specs/I0068_v1_2_4.yaml",
  "operationId": "createInvoices"
}
```

> The spec path must use the container path (`/opt/mockserver/specs/`), not the host path.

---

## Response Options

### Option 1 — Static `httpResponse`

Best for error scenarios and edge cases where the response body is fixed.

```json
"httpResponse": {
  "statusCode": 409,
  "headers": {
    "Content-Type": ["application/json"]
  },
  "body": "{\"status\": 409, \"error\": \"Conflict\", \"message\": \"Invoice already posted.\"}"
}
```

Note: the `body` value is a **JSON-encoded string** — inner quotes must be escaped with `\"`.

---

### Option 2 — Velocity Template

Best for success responses that need dynamic values derived from the request or runtime state. See the [Velocity Template Reference](#velocity-template-reference) section for full details.

```json
"httpResponseTemplate": {
  "templateType": "VELOCITY",
  "template": "..."
}
```

The template returns a pseudo-JSON structure using **single quotes** for the outer envelope, with the body as an escaped string inside:

```velocity
{
  'statusCode': 200,
  'headers': { 'Content-Type': ['application/json'] },
  'body': '{\"field\": \"value\"}'
}
```

---

### Option 3 — JavaScript Template

An alternative to Velocity when you prefer imperative logic or native JSON manipulation. MockServer 5.x runs JavaScript via the JVM scripting engine (Nashorn on Java 11).

```json
"httpResponseTemplate": {
  "templateType": "JAVASCRIPT",
  "template": "..."
}
```

The template must `return` a response object. The `request` variable is available with the same properties as in Velocity.

```javascript
var body = JSON.parse(request.body);
var refDoc = body.invoiceRequest.referenceDocumentNumber;

return {
  statusCode: 200,
  headers: { 'Content-Type': ['application/json'] },
  body: JSON.stringify({
    invoiceResponse: {
      referenceDocumentNumber: refDoc,
      invoiceNumber: Math.random().toString(36).substring(2, 12).toUpperCase(),
      postingDate: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
      return: [{ messageType: 'S', message: 'Invoice posted successfully.' }]
    }
  })
};
```

**When to use JavaScript over Velocity:**

| Situation | Prefer |
|---|---|
| JSON parsing, array manipulation | JavaScript — native `JSON.parse` / `JSON.stringify` |
| Date arithmetic, math operations | JavaScript — built-in `Date`, `Math` |
| Complex conditional branching | JavaScript — cleaner syntax |
| Simple field echo or date stamp | Velocity — less overhead, no JVM script engine startup |
| Java class access needed | Velocity — reflection is not available in Nashorn |

> **Note:** Nashorn is deprecated as of Java 11 and removed in Java 15+. If MockServer is ever upgraded to a Java 15+ base image, JavaScript templates will require GraalVM JS or will stop working. Velocity does not have this risk.

---

## Velocity Template Reference

### Built-in variables

#### Request object — `$request`

| Property | Type | Example value |
|---|---|---|
| `$request.method` | `String` | `"POST"` |
| `$request.path` | `String` | `"/CreateInvoices"` |
| `$request.bodyAsString` | `String` | Raw UTF-8 request body |
| `$request.body` | `Body<?>` | Body object (call `.value` for raw string) |
| `$request.bodyAsBytes` | `byte[]` | Raw body bytes |
| `$request.headers` | `Headers` | All request headers |
| `$request.queryStringParameters` | `Parameters` | Query string params |
| `$request.cookies` | `Cookies` | Request cookies |
| `$request.secure` | `boolean` | `true` if HTTPS |
| `$request.keepAlive` | `boolean` | `true` if keep-alive connection |

**Accessing headers:**
```velocity
## Single value
$request.headers.getValues("Authorization").get(0)

## Check presence
#if($request.headers.containsEntry("Authorization", "Bearer my-token"))
```

**Accessing query parameters:**
```velocity
## Single value (returns List<String>)
$request.queryStringParameters.getValues("documentType").get(0)
```

**Accessing cookies:**
```velocity
$request.cookies.getCookies().get("session")
```

---

#### Random value helpers

MockServer injects a dynamic resolver that handles `$rand_*` variables at render time.

| Variable | Type | Description |
|---|---|---|
| `$rand_int_<N>` | `int` | Random integer from `0` to `N-1`. Replace `N` with any positive integer. |
| `$rand_bytes_<N>` | `String` | `N` random bytes encoded as a lowercase hex string. |

Examples:
```velocity
$rand_int_100     ## 0–99
$rand_int_1000    ## 0–999
$rand_int_9       ## 0–8  (useful for single-digit random values)
$rand_bytes_8     ## e.g. "a3f09c1b4e72d856"
```

---

### Generating today's date

```velocity
#set($ld  = $request.class.forName("java.time.LocalDate"))
#set($dtf = $request.class.forName("java.time.format.DateTimeFormatter"))
#set($today = $ld.getMethod("now").invoke(null))
#set($fmt = $dtf.getMethod("ofPattern", $request.class.forName("java.lang.String")).invoke(null, "yyyyMMdd"))
#set($postingDate = $today.format($fmt))
```

Result: `$postingDate` → `20260601`

Change the format string to suit — e.g. `"yyyy-MM-dd"` → `2026-06-01`.

---

### Extracting a field from the request body

```velocity
#set($om       = $request.class.forName("com.fasterxml.jackson.databind.ObjectMapper").newInstance())
#set($bodyNode = $om.readTree($request.bodyAsString))
#set($refDocNum = $bodyNode.get("invoiceRequest").get("referenceDocumentNumber").asText())
```

Navigate nested objects by chaining `.get("field")` calls. Use `.asText()` to extract the value as a string.

For arrays: `$bodyNode.get("items").get(0).get("id").asText()`

---

### Generating a random alphanumeric ID

```velocity
#set($uuid = $request.class.forName("java.util.UUID").getMethod("randomUUID").invoke(null))
#set($invoiceNumber = $uuid.toString().replace("-", "").substring(0, 10).toUpperCase())
```

Result: `$invoiceNumber` → `FBAC8F5950` (10-char uppercase alphanumeric, unique per request)

Adjust `substring(0, N)` for a different length. Max is 32 chars (full UUID without hyphens).

---

### Conditional logic

```velocity
#if($bodyNode.get("invoiceRequest").get("documentType").asText() == "FG")
  #set($docLabel = "Grant")
#else
  #set($docLabel = "Other")
#end
```

---

### Full template example (I0068 success)

```velocity
#set($ld  = $request.class.forName("java.time.LocalDate"))
#set($dtf = $request.class.forName("java.time.format.DateTimeFormatter"))
#set($today = $ld.getMethod("now").invoke(null))
#set($fmt = $dtf.getMethod("ofPattern", $request.class.forName("java.lang.String")).invoke(null, "yyyyMMdd"))
#set($postingDate = $today.format($fmt))
#set($om = $request.class.forName("com.fasterxml.jackson.databind.ObjectMapper").newInstance())
#set($bodyNode = $om.readTree($request.bodyAsString))
#set($refDocNum = $bodyNode.get("invoiceRequest").get("referenceDocumentNumber").asText())
#set($uuid = $request.class.forName("java.util.UUID").getMethod("randomUUID").invoke(null))
#set($invoiceNumber = $uuid.toString().replace("-", "").substring(0, 10).toUpperCase())
{
  'statusCode': 200,
  'headers': { 'Content-Type': ['application/json'] },
  'body': '{"invoiceResponse": {"requestID": "REQ-$postingDate$invoiceNumber", "referenceDocumentNumber": "$refDocNum", "invoiceNumber": "$invoiceNumber", "postingDate": "$postingDate", "return": [{"messageType": "S", "message": "Invoice $invoiceNumber posted successfully."}]}}'
}
```

---

## Using Java Classes in Velocity Templates

Velocity's built-in variables cover basic request inspection and simple random numbers. For anything beyond that — date formatting, JSON parsing, UUID generation, math, string manipulation — you can reach into the JVM directly using Java reflection via `$request.class.forName(...)`.

### How it works

`$request` is a live Java object. Velocity lets you call any public method on it, including `getClass()` (exposed as `.class`). From there you can load any class available on the MockServer classpath and invoke static or instance methods.

**Pattern for static methods:**
```velocity
#set($result = $request.class.forName("some.Class").getMethod("methodName").invoke(null))
```

**Pattern for instance methods (requires instantiation):**
```velocity
#set($instance = $request.class.forName("some.Class").newInstance())
#set($result   = $instance.someMethod($arg))
```

**Pattern for methods with arguments:**
```velocity
#set($stringClass = $request.class.forName("java.lang.String"))
#set($result = $request.class.forName("some.Class")
               .getMethod("methodName", $stringClass)
               .invoke(null, "my-argument"))
```

---

### Commonly used Java classes

#### `java.time.LocalDate` / `java.time.LocalDateTime` — current date and time

```velocity
#set($ld      = $request.class.forName("java.time.LocalDate"))
#set($today   = $ld.getMethod("now").invoke(null))
## today is a LocalDate — call .toString() for ISO format: "2026-06-01"

#set($ldt     = $request.class.forName("java.time.LocalDateTime"))
#set($now     = $ldt.getMethod("now").invoke(null))
## now is a LocalDateTime — e.g. "2026-06-01T14:32:05.123"
```

#### `java.time.format.DateTimeFormatter` — custom date formats

```velocity
#set($dtf     = $request.class.forName("java.time.format.DateTimeFormatter"))
#set($strCls  = $request.class.forName("java.lang.String"))
#set($fmt     = $dtf.getMethod("ofPattern", $strCls).invoke(null, "yyyyMMdd"))
#set($dateStr = $today.format($fmt))
## $dateStr → "20260601"
```

Common format patterns:

| Pattern | Output |
|---|---|
| `yyyyMMdd` | `20260601` |
| `yyyy-MM-dd` | `2026-06-01` |
| `MM/dd/yyyy` | `06/01/2026` |
| `yyyy-MM-dd'T'HH:mm:ss` | `2026-06-01T14:32:05` |

#### `java.util.UUID` — random unique identifiers

```velocity
#set($uuid = $request.class.forName("java.util.UUID").getMethod("randomUUID").invoke(null))
#set($fullUuid  = $uuid.toString())
## "a3f09c1b-4e72-d856-..."  (standard UUID format)

#set($compactId = $uuid.toString().replace("-", "").substring(0, 10).toUpperCase())
## "A3F09C1B4E"  (10-char alphanumeric)
```

#### `com.fasterxml.jackson.databind.ObjectMapper` — JSON parsing

```velocity
#set($om       = $request.class.forName("com.fasterxml.jackson.databind.ObjectMapper").newInstance())
#set($bodyNode = $om.readTree($request.bodyAsString))

## Read a string field
#set($val  = $bodyNode.get("fieldName").asText())

## Read a nested field
#set($val  = $bodyNode.get("parent").get("child").asText())

## Read an array element
#set($val  = $bodyNode.get("items").get(0).get("id").asText())

## Read a number
#set($num  = $bodyNode.get("amount").asDouble())

## Check if a field exists before reading
#if($bodyNode.has("optionalField"))
  #set($opt = $bodyNode.get("optionalField").asText())
#end
```

#### `java.lang.Math` — math operations

```velocity
#set($math   = $request.class.forName("java.lang.Math"))
#set($random = $math.getMethod("random").invoke(null))
## $random is a double between 0.0 and 1.0

#set($abs    = $math.getMethod("abs", $request.class.forName("java.lang.Double"))
               .invoke(null, -42.5))
## $abs → 42.5
```

#### `java.lang.String` — string utilities

Strings returned from `.asText()` or other calls are already Java `String` objects — you can call methods on them directly in Velocity without reflection:

```velocity
#set($upper = $refDocNum.toUpperCase())
#set($lower = $refDocNum.toLowerCase())
#set($trimmed = $refDocNum.trim())
#set($replaced = $refDocNum.replace("OLD", "NEW"))
#set($sub = $refDocNum.substring(0, 5))
#set($len = $refDocNum.length())
```

---

### Why reflection instead of direct instantiation?

Velocity's `#set` directive can only call methods on objects already in scope. You cannot write `new java.util.UUID()` in a Velocity template. The workaround is `$request.class.forName(...)` — it uses the request object as a bootstrap to access the JVM's class loader, from which you can load and invoke any class on the MockServer classpath.

---

Velocity templates are stored as a single escaped string inside the JSON file. Rules:

- Newlines → `\n`
- Double quotes inside the template → `\"`
- The outer `"template": "..."` uses standard JSON double-quote wrapping
- The Velocity response envelope uses **single quotes** (to avoid clashing with the JSON escaping)

---

## Sentinel Pattern

Every error scenario in this project uses a **sentinel value** — a predictable, obviously fake value in a specific field that triggers a specific response. This keeps test code readable and avoids brittle regex matching.

| Scenario | Field | Sentinel value |
|---|---|---|
| 400 Bad Request | `referenceDocumentNumber` | `INVALID-REQUEST-400` |
| 401 Unauthorized | `Authorization` header | `Bearer invalid-token` |
| 403 Forbidden | `Authorization` header | `Bearer forbidden-token` |
| 409 Conflict | `referenceDocumentNumber` | `DUPLICATE-CONFLICT-409` |
| 429 Too Many Requests | `referenceDocumentNumber` | `RATE-LIMIT-429` |
| 500 Server Error | `referenceDocumentNumber` | `ERROR-500` |
| 503 Unavailable | `referenceDocumentNumber` | `MAINTENANCE-503` |

The same sentinel convention is applied consistently across all integrations — use the same field name and value format when adding new scenarios.

---

## Adding a New Expectation

1. Open the relevant `expectations/IXXXX_expectations.json` file
2. Add a new object to the array with a unique `id`, appropriate `priority`, request matcher, and response
3. Reload the file on the running server:

```bash
curl -s -X PUT http://localhost:1080/mockserver/expectation \
  -H "Content-Type: application/json" \
  -d @expectations/IXXXX_expectations.json
```

4. Add a corresponding curl example to `curl-commands.md`

> For a full restart (e.g. after structural changes), use `docker compose down && docker compose up -d` — the initializer will reload all files automatically.
