/**
 * Core trace and span lifecycle management
 */

import { SpanKind, SpanStatusCode, context, trace } from '@opentelemetry/api';
import { getTracer } from './tracer-registry.ts';
import {
  createStateDir,
  writeTraceState,
  readTraceState,
  writeSpanState,
  readSpanState,
  deleteSpanState,
  removeStateDir,
  generateId,
  truncate,
  now,
  stateDirExists,
} from './utils.ts';
import type {
  SessionStartInput,
  SessionEndInput,
  PreToolUseInput,
  PostToolUseInput,
  SubagentStartInput,
  SubagentStopInput,
  TraceState,
  SpanState,
} from './types.ts';

export class TraceManager {
  private tracer;

  constructor() {
    this.tracer = getTracer();
  }

  /**
   * Start a new trace (SessionStart hook)
   */
  async startTrace(hookInput: SessionStartInput): Promise<void> {
    const { session_id, source, cwd } = hookInput;

    // Generate trace ID and root span ID
    const traceId = generateId(32);
    const spanId = generateId(16);

    // Create state directory
    await createStateDir(session_id);

    // Write trace state
    const traceState: TraceState = {
      trace_id: traceId,
      span_id: spanId,
      session_id,
      start_time: now(),
      source,
      cwd,
    };

    await writeTraceState(session_id, traceState);

    // Create and start the root trace span
    const span = this.tracer.startSpan('claude.session', {
      kind: SpanKind.SERVER,
      attributes: {
        'session.id': session_id,
        'session.source': source,
        'session.cwd': cwd,
        'session.trace_id': traceId,
      },
    });

    // Log span start
    console.error('[claude-otel-hooks] Trace started:', {
      session_id,
      trace_id: traceId,
      span_id: spanId,
      source,
    });

    // Don't end the span yet - it will be ended in endTrace()
    // Store the span context for later (we'll track via state files)
    span.end();
  }

  /**
   * End the trace (SessionEnd hook)
   */
  async endTrace(hookInput: SessionEndInput): Promise<void> {
    const { session_id, reason } = hookInput;

    // Load trace state
    const traceState = await readTraceState(session_id);

    if (!traceState) {
      console.error(`[claude-otel-hooks] No trace state found for session ${session_id}`);
      return;
    }

    // Calculate duration
    const duration = now() - traceState.start_time;

    // Create a span for the session end
    const span = this.tracer.startSpan('claude.session.end', {
      kind: SpanKind.SERVER,
      attributes: {
        'session.id': session_id,
        'session.trace_id': traceState.trace_id,
        'session.duration_ms': duration,
        'session.reason': reason,
      },
    });

    // Log span end
    console.error('[claude-otel-hooks] Trace ended:', {
      session_id,
      trace_id: traceState.trace_id,
      duration_ms: duration,
      reason,
    });

    span.end();

    // Clean up state directory
    await removeStateDir(session_id);
  }

  /**
   * Start a tool span (PreToolUse hook)
   */
  async startToolSpan(hookInput: PreToolUseInput): Promise<void> {
    const { session_id, tool_use_id, tool_name, tool_input } = hookInput;

    // Load trace state
    const traceState = await readTraceState(session_id);

    if (!traceState) {
      console.error(`[claude-otel-hooks] No trace state found for session ${session_id}`);
      return;
    }

    // Generate span ID
    const spanId = generateId(16);

    // Create span state
    const spanState: SpanState = {
      span_id: spanId,
      parent_span_id: traceState.span_id,
      start_time: now(),
      tool_name,
      tool_input,
    };

    // Write span state
    await writeSpanState(session_id, tool_use_id, spanState);

    // Create and start the tool span
    const span = this.tracer.startSpan(`tool.${tool_name}`, {
      kind: SpanKind.INTERNAL,
      attributes: {
        'tool.name': tool_name,
        'tool.use_id': tool_use_id,
        'tool.input': truncate(tool_input, 1000),
        'session.id': session_id,
      },
    });

    // Log span start
    console.error('[claude-otel-hooks] Tool span started:', {
      session_id,
      tool_use_id,
      tool_name,
      span_id: spanId,
    });

    span.end();
  }

  /**
   * End a tool span (PostToolUse hook)
   */
  async endToolSpan(hookInput: PostToolUseInput): Promise<void> {
    const { session_id, tool_use_id, tool_name, tool_response } = hookInput;

    // Load span state
    const spanState = await readSpanState(session_id, tool_use_id);

    if (!spanState) {
      console.error(`[claude-otel-hooks] No span state found for tool ${tool_use_id}`);
      return;
    }

    // Calculate duration
    const duration = now() - spanState.start_time;

    // Create a span for the tool end
    const span = this.tracer.startSpan(`tool.${tool_name}.end`, {
      kind: SpanKind.INTERNAL,
      attributes: {
        'tool.name': tool_name,
        'tool.use_id': tool_use_id,
        'tool.response': truncate(tool_response, 1000),
        'tool.duration_ms': duration,
        'session.id': session_id,
      },
    });

    // Log span end
    console.error('[claude-otel-hooks] Tool span ended:', {
      session_id,
      tool_use_id,
      tool_name,
      duration_ms: duration,
    });

    span.end();

    // Delete span state
    await deleteSpanState(session_id, tool_use_id);
  }

  /**
   * Start a subagent span (SubagentStart hook)
   */
  async startSubagentSpan(hookInput: SubagentStartInput): Promise<void> {
    const { session_id, agent_id, agent_type } = hookInput;

    // Load trace state
    const traceState = await readTraceState(session_id);

    if (!traceState) {
      console.error(`[claude-otel-hooks] No trace state found for session ${session_id}`);
      return;
    }

    // Generate span ID
    const spanId = generateId(16);

    // Create span state
    const spanState: SpanState = {
      span_id: spanId,
      parent_span_id: traceState.span_id,
      start_time: now(),
      agent_type,
    };

    // Write span state
    await writeSpanState(session_id, agent_id, spanState);

    // Create and start the subagent span
    const span = this.tracer.startSpan(`subagent.${agent_type}`, {
      kind: SpanKind.INTERNAL,
      attributes: {
        'subagent.id': agent_id,
        'subagent.type': agent_type,
        'session.id': session_id,
      },
    });

    // Log span start
    console.error('[claude-otel-hooks] Subagent span started:', {
      session_id,
      agent_id,
      agent_type,
      span_id: spanId,
    });

    span.end();
  }

  /**
   * End a subagent span (SubagentStop hook)
   */
  async endSubagentSpan(hookInput: SubagentStopInput): Promise<void> {
    const { session_id, agent_id, agent_transcript_path } = hookInput;

    // Load span state
    const spanState = await readSpanState(session_id, agent_id);

    if (!spanState) {
      console.error(`[claude-otel-hooks] No span state found for subagent ${agent_id}`);
      return;
    }

    // Calculate duration
    const duration = now() - spanState.start_time;

    // Create a span for the subagent end
    const span = this.tracer.startSpan(`subagent.${spanState.agent_type}.end`, {
      kind: SpanKind.INTERNAL,
      attributes: {
        'subagent.id': agent_id,
        'subagent.type': spanState.agent_type || 'unknown',
        'subagent.transcript_path': agent_transcript_path,
        'subagent.duration_ms': duration,
        'session.id': session_id,
      },
    });

    // Log span end
    console.error('[claude-otel-hooks] Subagent span ended:', {
      session_id,
      agent_id,
      agent_type: spanState.agent_type,
      duration_ms: duration,
    });

    span.end();

    // Delete span state
    await deleteSpanState(session_id, agent_id);
  }
}
