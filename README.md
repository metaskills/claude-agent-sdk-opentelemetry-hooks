# Claude Agent SDK OpenTelemetry Hooks

Zero-configuration OpenTelemetry tracing for Claude Agent SDK applications using declarative hooks.

## Features

- ✅ Automatic trace creation for every agent session
- ✅ Span tracking for tool usage and subagents
- ✅ Zero configuration - works out of the box
- ✅ Console exporter for development debugging
- ✅ Declarative hooks (no code changes needed)
- ✅ Hierarchical span relationships

## To Do

This library currently uses Node.js 24's built-in TypeScript support for development and testing. Before publishing to npm, we need to:

- [ ] Add proper TypeScript compilation setup (tsconfig.json)
- [ ] Build dist/ folder with compiled JavaScript
- [ ] Test with compiled JS instead of native TS
- [ ] Update package.json main/exports fields
- [ ] Add pre-publish build scripts
- [ ] Consider ES modules vs CommonJS distribution

For now, this library is designed for local development using Node 24's `--experimental-strip-types` or native TypeScript execution.

## What This Does

This library automatically instruments your Claude Agent SDK applications with OpenTelemetry tracing. It creates a trace for each session and child spans for every tool invocation and subagent launch, giving you complete visibility into your agent's execution flow.

All traces are output to console (stderr) in JSON format, making it easy to debug and understand what your agent is doing.

## Installation

### From Your Project

For local development, install as a dev dependency from the source directory:

```bash
npm install --save-dev ./path/to/claude-agent-sdk-opentelemetry-hooks
```

Or if you've published to npm (coming soon):

```bash
npm install --save-dev claude-agent-sdk-opentelemetry-hooks
```

## Quick Start

### 1. Initialize OpenTelemetry in Your Agent

**Important**: You must initialize OpenTelemetry SDK in your agent code BEFORE using hooks.

```typescript
import { initializeOtelHooks } from 'claude-agent-sdk-opentelemetry-hooks';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { ConsoleSpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-node';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

// Initialize OpenTelemetry SDK
const resource = new Resource({
  [ATTR_SERVICE_NAME]: 'my-knowledge-agent',
});

const sdk = new NodeSDK({
  resource,
  spanProcessors: [
    new SimpleSpanProcessor(new ConsoleSpanExporter())
    // Add more span processors here (e.g., Langfuse, Jaeger, etc.)
  ]
});

sdk.start();

// Initialize hooks with shared tracer
const otelHooks = initializeOtelHooks();
console.log('✅ OpenTelemetry hooks initialized');
console.log(`📂 State directory: ${otelHooks.getStateDir('{session_id}')}`);
```

**With Langfuse** (or other span processors):

```typescript
import { LangfuseSpanProcessor } from '@langfuse/otel';

const langfuseProcessor = new LangfuseSpanProcessor({
  baseUrl: process.env.LANGFUSE_BASE_URL,
  secretKey: process.env.LANGFUSE_SECRET_KEY,
  publicKey: process.env.LANGFUSE_PUBLIC_KEY,
  exportMode: 'immediate',
});

const sdk = new NodeSDK({
  resource,
  spanProcessors: [
    new SimpleSpanProcessor(new ConsoleSpanExporter()),
    langfuseProcessor  // Add custom processors
  ]
});

sdk.start();
const otelHooks = initializeOtelHooks();
```

### 2. Configure Hooks

Create or update `.claude/settings.json` in your project root:

```json
{
  "hooks": {
    "SessionStart": [{
      "matcher": "startup",
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/session-start.sh"
      }]
    }],
    "SessionEnd": [{
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/session-end.sh"
      }]
    }],
    "PreToolUse": [{
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/pre-tool-use.sh"
      }]
    }],
    "PostToolUse": [{
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/post-tool-use.sh"
      }]
    }],
    "SubagentStart": [{
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/subagent-start.sh"
      }]
    }],
    "SubagentStop": [{
      "hooks": [{
        "type": "command",
        "command": "node_modules/claude-agent-sdk-opentelemetry-hooks/hooks/subagent-stop.sh"
      }]
    }]
  }
}
```

### 3. Enable Hooks in Your Agent

Update your agent code to load project settings:

```typescript
import { query } from '@anthropic-ai/claude-agent-sdk';

const result = query({
  prompt: "Your prompt",
  options: {
    settingSources: ["project"],  // REQUIRED to load .claude/settings.json
    // ... other options
  }
});
```

### 4. Run Your Agent

```bash
node agent.ts
```

You'll now see OpenTelemetry trace output in stderr alongside your agent's execution!

## How It Works

This library uses Claude Agent SDK's declarative hooks system to automatically:

1. **Create a trace** when your agent session starts (SessionStart hook)
2. **Create spans for every tool execution** (PreToolUse/PostToolUse hooks)
3. **Create spans for subagent invocations** (SubagentStart/SubagentStop hooks)
4. **End the trace** when your session completes (SessionEnd hook)

### Trace Hierarchy

```
Session Trace (SessionStart → SessionEnd)
├── Tool Span: Read (PreToolUse → PostToolUse)
│   └── Attributes: tool.name, tool.input, tool.response
├── Tool Span: Bash (PreToolUse → PostToolUse)
└── Subagent Span (SubagentStart → SubagentStop)
    ├── Tool Span: Write
    └── Tool Span: Read
```

### State Management

The library uses filesystem-based state management to coordinate trace context across independent hook invocations:

- State directory: `/tmp/claude-otel-{session_id}/`
- Contains trace.json (session-level state)
- Contains spans/*.json (span-level state)
- Automatically cleaned up on SessionEnd

## Span Attributes

### Session Trace

- `session.id`: Session UUID
- `session.source`: "startup" | "resume" | "clear" | "compact"
- `session.cwd`: Working directory
- `session.trace_id`: OpenTelemetry trace ID

### Tool Span

- `tool.name`: Tool name (Read, Bash, etc.)
- `tool.use_id`: Unique tool use ID
- `tool.input`: JSON.stringify(tool_input) [truncated to 1000 chars]
- `tool.response`: JSON.stringify(tool_response) [truncated to 1000 chars]
- `tool.duration_ms`: Execution duration

### Subagent Span

- `subagent.id`: Agent ID
- `subagent.type`: Agent type (e.g., "explore", "plan")
- `subagent.transcript_path`: Path to subagent transcript
- `subagent.duration_ms`: Execution duration

## Architecture

### Why Declarative Hooks?

SessionStart and SessionEnd hooks **ONLY work with declarative (shell script) configuration**, not programmatic callbacks. This is a Claude Agent SDK limitation. Therefore, this library uses shell scripts that call Node.js for OpenTelemetry operations.

### Shell → Node.js Flow

1. Hook fires (shell script)
2. Shell script reads hook input from stdin
3. Shell script calls `node lib/otel-cli.ts <command>`
4. Node.js reads/writes state files in `/tmp/claude-otel-{session_id}/`
5. Node.js exports span to console via OpenTelemetry
6. Shell script returns `{"continue": true}` to allow agent to proceed

### Error Handling

Telemetry failures **never block the agent**. All errors are logged to stderr but the hooks always return success, ensuring your agent continues functioning even if tracing fails.

## Requirements

- Claude Agent SDK v0.1.55 or later
- Node.js v18 or later (with native TypeScript support)
- Bash shell

## Troubleshooting

### Traces not appearing?

1. Check that your agent code includes `settingSources: ["project"]` in query() options
2. Verify `.claude/settings.json` exists and has correct hook paths
3. Check that hook scripts are executable: `chmod +x hooks/*.sh`
4. Look for error messages in stderr output

### State directory errors?

Check that `/tmp/` is writable and not full:

```bash
ls -la /tmp/claude-otel-*
```

Clean up orphaned state directories if needed:

```bash
rm -rf /tmp/claude-otel-*
```

### Hook scripts not executing?

Verify the command paths in `.claude/settings.json` are correct relative to your working directory.

## Development

This library is part of the `06-chat-with-otel-hooks` experiment in the Claude Agent SDK experiments repository.

### File Structure

```
src/claude-agent-sdk-opentelemetry-hooks/
├── package.json
├── README.md
├── hooks/               # Shell scripts
│   ├── session-start.sh
│   ├── session-end.sh
│   ├── pre-tool-use.sh
│   ├── post-tool-use.sh
│   ├── subagent-start.sh
│   └── subagent-stop.sh
└── lib/                 # TypeScript source
    ├── otel-cli.ts      # CLI entry point
    ├── trace-manager.ts # Core trace/span logic
    ├── exporter.ts      # Console exporter
    ├── types.ts         # Type definitions
    └── utils.ts         # Utilities
```

## License

MIT

## References

- [Claude Agent SDK Documentation](https://platform.claude.com/docs/en/agent-sdk/typescript.md)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs/)
- [04-hooks Experiment](../../04-hooks/) - Hook testing reference
- [Hooks.md](../../04-hooks/Hooks.md) - Complete hooks reference
