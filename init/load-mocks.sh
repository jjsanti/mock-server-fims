#!/bin/sh
set -e

MOCKSERVER_URL="http://${MOCKSERVER_HOST}:${MOCKSERVER_PORT}"

echo "Waiting for MockServer to be ready..."
until curl -s -o /dev/null -w "%{http_code}" -X PUT "$MOCKSERVER_URL/mockserver/status" | grep -q "200"; do
  sleep 2
done
echo "MockServer is ready."
echo ""

echo "Loading mock expectations into MockServer at $MOCKSERVER_URL"
echo ""

EXPECTATIONS_DIR="${EXPECTATIONS_DIR:-/expectations/v1}"
LOADED=0
FAILED=0

echo "Loading from: $EXPECTATIONS_DIR"
echo ""

for file in "$EXPECTATIONS_DIR"/*.json; do
  name=$(basename "$file" .json)
  printf "  %-35s" "$name"

  response=$(curl -s -o /tmp/curl_body -w "%{http_code}" \
    -X PUT \
    -H "Content-Type: application/json" \
    -d "@$file" \
    "$MOCKSERVER_URL/mockserver/expectation")

  if [ "$response" = "201" ]; then
    echo "OK"
    LOADED=$((LOADED + 1))
  else
    echo "FAILED (HTTP $response)"
    cat /tmp/curl_body
    echo ""
    FAILED=$((FAILED + 1))
  fi
done

echo ""
echo "Done: $LOADED loaded, $FAILED failed."

if [ "$FAILED" -gt 0 ]; then
  exit 1
fi
