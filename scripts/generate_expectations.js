#!/usr/bin/env node
/**
 * generate_expectations.js
 *
 * Generates a MockServer expectations JSON file from an OpenAPI 3.x spec.
 * Produces sentinel-based error expectations (priority 10) and a spec-validated
 * success fallback (priority 0) for each path/method in the spec.
 *
 * Usage:
 *   node generate_expectations.js <spec-file> [options]
 *
 * Options:
 *   --id <IXXXX>              Integration ID prefix (e.g. I0060). Default: spec filename stem.
 *   --sentinel-param <name>   Query param to use as error sentinel discriminator (GET ops).
 *                             Auto-detected (first required param, else first param) if omitted.
 *   --sentinel-field <path>   Dot-path to body field used as error sentinel (POST/PUT ops).
 *                             e.g. invoiceRequest.referenceDocumentNumber
 *                             Auto-detected (first string leaf in request body) if omitted.
 *   --out <file>              Output path. Default: <id>_expectations.json next to the spec.
 *
 * Requirements:
 *   npm install js-yaml
 *
 * Notes:
 *   - Success response bodies are generated as TODO placeholders — fill them in
 *     with realistic data matching the actual integration response schema.
 *   - 200E (business not-found) response body is also a placeholder — update it
 *     to match the integration's error envelope structure.
 *   - Sentinel values are generic. For fields with strict patterns (e.g. digits-only),
 *     override via --sentinel-param / --sentinel-field and adjust values manually.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

let yaml;
try {
  yaml = require('js-yaml');
} catch {
  console.error('js-yaml is required: npm install js-yaml');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Schema resolution helpers
// ---------------------------------------------------------------------------

function resolveRef(spec, ref) {
  return ref.replace(/^#\//, '').split('/').reduce((node, part) => node[part], spec);
}

function deref(spec, obj) {
  if (obj && typeof obj === 'object' && '$ref' in obj) {
    return deref(spec, resolveRef(spec, obj['$ref']));
  }
  return obj;
}

/**
 * Recursively find the first leaf string field in a schema.
 * Returns { path: [{key, isArray}], schema } or null.
 * isArray=true means that key maps to an array in the body — buildNested will
 * wrap its children in [...] when constructing the sentinel JSON.
 * Required properties are tried before optional ones.
 */
function findFirstStringField(spec, schema, path = []) {
  schema = deref(spec, schema);
  if (!schema || typeof schema !== 'object') return null;

  if (schema.type === 'string') return { path, schema };

  if (schema.type === 'object' || schema.properties) {
    const props    = schema.properties || {};
    const required = schema.required   || [];
    const ordered  = [
      ...required.filter(k => k in props),
      ...Object.keys(props).filter(k => !required.includes(k)),
    ];
    for (const key of ordered) {
      const propSchema = deref(spec, props[key]);
      // Traverse into array items, marking this key as an array node
      if (propSchema && propSchema.type === 'array' && propSchema.items) {
        const result = findFirstStringField(spec, propSchema.items, [...path, { key, isArray: true }]);
        if (result) return result;
      } else {
        const result = findFirstStringField(spec, propSchema, [...path, { key, isArray: false }]);
        if (result) return result;
      }
    }
  }

  for (const compound of ['allOf', 'oneOf', 'anyOf']) {
    if (schema[compound]) {
      for (const sub of schema[compound]) {
        const result = findFirstStringField(spec, sub, path);
        if (result) return result;
      }
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// Sentinel values
// ---------------------------------------------------------------------------

const SENTINELS = {
  not_found:   'NOTFOUND',
  bad_request: 'INVALID--BAD!!',  // intentionally violates alphanumeric patterns
  conflict:    'CONFLICT0001',
  rate_limit:  'RATELIMIT001',
  error_500:   'ERROR500XXXX',
  maintenance: 'MAINTAIN0503',
  created_201: 'NEW-ALLOC-201',
};

function sentinelVal(type, fieldSchema) {
  const raw = SENTINELS[type];
  const max = fieldSchema && fieldSchema.maxLength;
  return max && raw.length > max ? raw.slice(0, max) : raw;
}

// ---------------------------------------------------------------------------
// Standard error response bodies
// ---------------------------------------------------------------------------

const ERROR_TITLES = {
  400: ['Bad Request',            'Request is malformed or contains invalid parameters.'],
  401: ['Unauthorized',           'OAuth 2.0 authentication required.'],
  403: ['Forbidden',              "Client lacks required 'api' scope."],
  404: ['Not Found',              'Endpoint does not exist.'],
  409: ['Conflict',               'Duplicate or conflicting record.'],
  415: ['Unsupported Media Type', 'Content-Type not supported. Use application/json.'],
  429: ['Too Many Requests',      'Rate limit exceeded. Retry after 60 seconds.'],
  500: ['Internal Server Error',  'Unexpected error in SAP BTP or SAP S/4HANA.'],
  503: ['Service Unavailable',    'SAP BTP service temporarily unavailable.'],
};

function errorResponse(status) {
  const [error, message] = ERROR_TITLES[status];
  const headers = { 'Content-Type': ['application/json'] };
  if (status === 401) headers['WWW-Authenticate'] = ['Bearer realm="SAP BTP", error="invalid_token"'];
  if (status === 429) headers['Retry-After'] = ['60'];
  if (status === 503) headers['Retry-After'] = ['300'];
  return {
    statusCode: status,
    headers,
    body: JSON.stringify({ status, error, message }),
  };
}

function successPlaceholder(status, integrationId) {
  return {
    statusCode: status,
    headers: { 'Content-Type': ['application/json'] },
    body: JSON.stringify({ TODO: `Replace with a realistic ${integrationId} ${status} response body.` }),
  };
}

// ---------------------------------------------------------------------------
// Expectation assembly
// ---------------------------------------------------------------------------

const TIMES_UNLIMITED = { unlimited: true };

function expectation(id, priority, httpRequest, httpResponse) {
  return { id, priority, httpRequest, httpResponse, times: TIMES_UNLIMITED };
}

/**
 * Build a nested object from a path and leaf value.
 * path is an array of {key, isArray} segments from findFirstStringField,
 * or plain strings (from --sentinel-field override parsing).
 * isArray=true wraps the next level in an array: { key: [{ ... }] }
 */
function buildNested(path, value) {
  if (!path || path.length === 0) return value;

  const normalize = seg => typeof seg === 'string' ? { key: seg, isArray: false } : seg;

  const obj = {};
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const { key, isArray } = normalize(path[i]);
    if (isArray) {
      cur[key] = [{}];
      cur = cur[key][0];
    } else {
      cur[key] = {};
      cur = cur[key];
    }
  }
  const { key: lastKey, isArray: lastIsArray } = normalize(path[path.length - 1]);
  cur[lastKey] = lastIsArray ? [value] : value;
  return obj;
}

// ---------------------------------------------------------------------------
// GET operation expectations
// ---------------------------------------------------------------------------

function genGetExpectations(spec, apiPath, op, integrationId, specFilename, sentinelParamOverride) {
  const exps  = [];
  const codes = new Set(Object.keys(op.responses || {}).map(Number).filter(n => !isNaN(n)));
  const opId  = op.operationId || '';
  const pfx   = integrationId;

  // Determine sentinel parameter
  let paramName   = sentinelParamOverride || null;
  let paramSchema = {};

  if (!paramName) {
    const params   = op.parameters || [];
    const query    = params.filter(p => p.in === 'query');
    const required = query.filter(p => p.required);
    const chosen   = (required.length ? required : query)[0];
    if (chosen) {
      paramName   = chosen.name;
      paramSchema = chosen.schema || {};
    }
  } else {
    const found = (op.parameters || []).find(p => p.name === paramName);
    if (found) paramSchema = found.schema || {};
  }

  const sentinelReq = type => ({
    method: 'GET',
    path: apiPath,
    queryStringParameters: { [paramName]: [sentinelVal(type, paramSchema)] },
  });

  const headerReq = authValue => ({
    method: 'GET', path: apiPath, headers: { Authorization: [authValue] },
  });

  // 200E — business not-found
  if (paramName && codes.has(200)) {
    const nfVal = sentinelVal('not_found', paramSchema);
    exps.push(expectation(`${pfx}-not-found-200E`, 10, sentinelReq('not_found'), {
      statusCode: 200,
      headers: { 'Content-Type': ['application/json'] },
      body: JSON.stringify({
        TODO: `Replace with the ${integrationId} not-found business error envelope.`,
        hint: `Use messageType "E" and reference ${paramName}=${nfVal}`,
      }),
    }));
  }

  if (paramName && codes.has(400)) exps.push(expectation(`${pfx}-bad-request-400`,   10, sentinelReq('bad_request'), errorResponse(400)));
  if (codes.has(401))              exps.push(expectation(`${pfx}-unauthorized-401`,   10, headerReq('Bearer invalid-token'),   errorResponse(401)));
  if (codes.has(403))              exps.push(expectation(`${pfx}-forbidden-403`,      10, headerReq('Bearer forbidden-token'), errorResponse(403)));

  if (codes.has(404)) {
    const r = errorResponse(404);
    r.body = JSON.stringify({ status: 404, error: 'Not Found', message: `GET ${apiPath}/unknown does not exist.` });
    exps.push(expectation(`${pfx}-not-found-404`, 10, { method: 'GET', path: `${apiPath}/unknown` }, r));
  }

  if (paramName && codes.has(409)) exps.push(expectation(`${pfx}-conflict-409`,     10, sentinelReq('conflict'),    errorResponse(409)));
  if (paramName && codes.has(429)) exps.push(expectation(`${pfx}-rate-limit-429`,   10, sentinelReq('rate_limit'),  errorResponse(429)));
  if (paramName && codes.has(500)) exps.push(expectation(`${pfx}-server-error-500`, 10, sentinelReq('error_500'),   errorResponse(500)));
  if (paramName && codes.has(503)) exps.push(expectation(`${pfx}-unavailable-503`,  10, sentinelReq('maintenance'), errorResponse(503)));

  // Priority 0 — spec-validated success fallback
  const successReq = { specUrlOrPayload: `file:/opt/mockserver/specs/${specFilename}` };
  if (opId) successReq.operationId = opId;
  exps.push(expectation(`${pfx}-success-200`, 0, successReq, successPlaceholder(200, integrationId)));

  return exps;
}

// ---------------------------------------------------------------------------
// POST / PUT / PATCH operation expectations
// ---------------------------------------------------------------------------

function genPostExpectations(spec, apiPath, method, op, integrationId, specFilename, sentinelFieldOverride) {
  const exps  = [];
  const codes = new Set(Object.keys(op.responses || {}).map(Number).filter(n => !isNaN(n)));
  const opId  = op.operationId || '';
  const pfx   = integrationId;
  const m     = method.toUpperCase();

  // Determine sentinel field
  let fieldKeys   = null;
  let fieldSchema = {};

  if (sentinelFieldOverride) {
    // Support array notation: "a.b[].c" → [{key:'a'}, {key:'b', isArray:true}, {key:'c'}]
    fieldKeys = sentinelFieldOverride.split('.').map(seg => {
      if (seg.endsWith('[]')) return { key: seg.slice(0, -2), isArray: true };
      return { key: seg, isArray: false };
    });
  } else {
    const bodySchema = ((op.requestBody || {}).content || {})['application/json']?.schema;
    if (bodySchema) {
      const result = findFirstStringField(spec, bodySchema);
      if (result) {
        fieldKeys   = result.path;
        fieldSchema = result.schema;
      }
    }
  }

  const sentinelBodyReq = type => ({
    method: m,
    path: apiPath,
    body: {
      type: 'JSON',
      json: buildNested(fieldKeys, sentinelVal(type, fieldSchema)),
      matchType: 'ONLY_MATCHING_FIELDS',
    },
  });

  const headerReq = authValue => ({
    method: m, path: apiPath, headers: { Authorization: [authValue] },
  });

  const successCode = codes.has(201) ? 201 : 200;

  if (fieldKeys) exps.push(expectation(`${pfx}-created-${successCode}`, 10, sentinelBodyReq('created_201'), successPlaceholder(successCode, integrationId)));

  if (fieldKeys && codes.has(400)) exps.push(expectation(`${pfx}-bad-request-400`,   10, sentinelBodyReq('bad_request'), errorResponse(400)));
  if (codes.has(401))              exps.push(expectation(`${pfx}-unauthorized-401`,   10, headerReq('Bearer invalid-token'),   errorResponse(401)));
  if (codes.has(403))              exps.push(expectation(`${pfx}-forbidden-403`,      10, headerReq('Bearer forbidden-token'), errorResponse(403)));

  if (codes.has(404)) {
    const r = errorResponse(404);
    r.body = JSON.stringify({ status: 404, error: 'Not Found', message: `${m} ${apiPath}/unknown does not exist.` });
    exps.push(expectation(`${pfx}-not-found-404`, 10, { method: m, path: `${apiPath}/unknown` }, r));
  }

  if (fieldKeys && codes.has(409)) exps.push(expectation(`${pfx}-conflict-409`,     10, sentinelBodyReq('conflict'),    errorResponse(409)));

  if (codes.has(415)) {
    exps.push(expectation(`${pfx}-unsup-media-415`, 10,
      { method: m, path: apiPath, headers: { 'Content-Type': ['application/xml'] } },
      errorResponse(415),
    ));
  }

  if (fieldKeys && codes.has(429)) exps.push(expectation(`${pfx}-rate-limit-429`,   10, sentinelBodyReq('rate_limit'),  errorResponse(429)));
  if (fieldKeys && codes.has(500)) exps.push(expectation(`${pfx}-server-error-500`, 10, sentinelBodyReq('error_500'),   errorResponse(500)));
  if (fieldKeys && codes.has(503)) exps.push(expectation(`${pfx}-unavailable-503`,  10, sentinelBodyReq('maintenance'), errorResponse(503)));

  // Priority 0 — spec-validated success fallback
  const successReq = { specUrlOrPayload: `file:/opt/mockserver/specs/${specFilename}` };
  if (opId) successReq.operationId = opId;
  exps.push(expectation(`${pfx}-success-200`, 0, successReq, successPlaceholder(200, integrationId)));

  return exps;
}

// ---------------------------------------------------------------------------
// Top-level driver
// ---------------------------------------------------------------------------

function generate({ specFile, integrationId, sentinelParam, sentinelField, outFile }) {
  const specPath     = path.resolve(specFile);
  const specFilename = path.basename(specPath);
  const spec         = yaml.load(fs.readFileSync(specPath, 'utf8'));

  if (!integrationId) {
    integrationId = path.basename(specPath, path.extname(specPath)).split('_')[0];
  }

  const outputPath = outFile
    ? path.resolve(outFile)
    : path.join(path.dirname(specPath), `${integrationId}_expectations.json`);

  const allExps = [];

  for (const [apiPath, pathItem] of Object.entries(spec.paths || {})) {
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const op = pathItem[method];
      if (!op) continue;

      const exps = method === 'get'
        ? genGetExpectations(spec, apiPath, op, integrationId, specFilename, sentinelParam)
        : genPostExpectations(spec, apiPath, method, op, integrationId, specFilename, sentinelField);

      allExps.push(...exps);
    }
  }

  fs.writeFileSync(outputPath, JSON.stringify(allExps, null, 2) + '\n');
  return { outputPath, expectations: allExps };
}

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = argv.slice(2);
  if (!args.length || args[0] === '--help' || args[0] === '-h') {
    console.log('Usage: node generate_expectations.js <spec-file> [--id IXXXX] [--sentinel-param name] [--sentinel-field dot.path] [--out file]');
    process.exit(0);
  }

  const opts = { specFile: args[0] };
  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--id':             opts.integrationId = args[++i]; break;
      case '--sentinel-param': opts.sentinelParam = args[++i]; break;
      case '--sentinel-field': opts.sentinelField = args[++i]; break;
      case '--out':            opts.outFile       = args[++i]; break;
      default:
        console.error(`Unknown option: ${args[i]}`);
        process.exit(1);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

const opts = parseArgs(process.argv);
const { outputPath, expectations } = generate(opts);

console.log(`Generated ${expectations.length} expectations → ${outputPath}`);
console.log();
for (const e of expectations) {
  console.log(`  [p${e.priority}]`.padEnd(8) + e.id);
}
