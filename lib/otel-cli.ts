#!/usr/bin/env node

/**
 * CLI entry point for OpenTelemetry hooks
 * Called by shell scripts with commands and hook input via stdin
 */

import { TraceManager } from './trace-manager.ts';
import { readStdin } from './utils.ts';
import type {
  HookInput,
  SessionStartInput,
  SessionEndInput,
  PreToolUseInput,
  PostToolUseInput,
  SubagentStartInput,
  SubagentStopInput,
} from './types.ts';

async function main() {
  try {
    // Get command from arguments
    const command = process.argv[2];

    if (!command) {
      console.error('[claude-otel-hooks] Error: No command specified');
      process.exit(0); // Don't block agent
    }

    // Read hook input from stdin
    const hookInput = await readStdin();

    // Create trace manager
    const manager = new TraceManager();

    // Route command to appropriate handler
    switch (command) {
      case 'start-trace':
        await manager.startTrace(hookInput as SessionStartInput);
        break;

      case 'end-trace':
        await manager.endTrace(hookInput as SessionEndInput);
        break;

      case 'start-span': {
        const spanType = process.argv[3]; // 'tool' or 'subagent'

        if (spanType === 'tool') {
          await manager.startToolSpan(hookInput as PreToolUseInput);
        } else if (spanType === 'subagent') {
          await manager.startSubagentSpan(hookInput as SubagentStartInput);
        } else {
          console.error(`[claude-otel-hooks] Error: Unknown span type: ${spanType}`);
        }
        break;
      }

      case 'end-span': {
        const spanType = process.argv[3]; // 'tool' or 'subagent'

        if (spanType === 'tool') {
          await manager.endToolSpan(hookInput as PostToolUseInput);
        } else if (spanType === 'subagent') {
          await manager.endSubagentSpan(hookInput as SubagentStopInput);
        } else {
          console.error(`[claude-otel-hooks] Error: Unknown span type: ${spanType}`);
        }
        break;
      }

      default:
        console.error(`[claude-otel-hooks] Error: Unknown command: ${command}`);
    }

    // Exit successfully (don't block agent even if there were issues)
    process.exit(0);
  } catch (error) {
    // Log error but don't throw - telemetry failures should never block the agent
    console.error(`[claude-otel-hooks] Error: ${(error as Error).message}`);
    process.exit(0);
  }
}

main();
