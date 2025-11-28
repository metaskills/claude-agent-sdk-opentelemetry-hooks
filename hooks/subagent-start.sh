#!/bin/bash
set -euo pipefail

# Read hook input from stdin
HOOK_DATA=$(cat)

# Call Node.js CLI to start subagent span
node "$(dirname "$0")/../lib/otel-cli.ts" start-span subagent <<EOF
$HOOK_DATA
EOF

# Return success to allow hook to continue
echo '{"continue": true}'
