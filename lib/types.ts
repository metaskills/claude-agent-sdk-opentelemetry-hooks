/**
 * Hook input type definitions based on Claude Agent SDK hooks specification
 */

// Base fields present in all hook inputs
export interface BaseHookInput {
  session_id: string;
  transcript_path: string;
  cwd: string;
  permission_mode?: string;
}

// SessionStart hook input
export interface SessionStartInput extends BaseHookInput {
  hook_event_name: 'SessionStart';
  source: 'startup' | 'resume' | 'clear' | 'compact';
}

// SessionEnd hook input
export interface SessionEndInput extends BaseHookInput {
  hook_event_name: 'SessionEnd';
  reason: string;
}

// PreToolUse hook input
export interface PreToolUseInput extends BaseHookInput {
  hook_event_name: 'PreToolUse';
  tool_name: string;
  tool_input: unknown;
  tool_use_id: string;
}

// PostToolUse hook input
export interface PostToolUseInput extends BaseHookInput {
  hook_event_name: 'PostToolUse';
  tool_name: string;
  tool_input: unknown;
  tool_response: unknown;
  tool_use_id: string;
}

// SubagentStart hook input
export interface SubagentStartInput extends BaseHookInput {
  hook_event_name: 'SubagentStart';
  agent_id: string;
  agent_type: string;
}

// SubagentStop hook input
export interface SubagentStopInput extends BaseHookInput {
  hook_event_name: 'SubagentStop';
  stop_hook_active: boolean;
  agent_id: string;
  agent_transcript_path: string;
}

// Union type for all hook inputs
export type HookInput =
  | SessionStartInput
  | SessionEndInput
  | PreToolUseInput
  | PostToolUseInput
  | SubagentStartInput
  | SubagentStopInput;

// State file structures
export interface TraceState {
  trace_id: string;
  span_id: string;
  session_id: string;
  start_time: number;
  source: string;
  cwd: string;
}

export interface SpanState {
  span_id: string;
  parent_span_id: string;
  start_time: number;
  // Tool-specific fields
  tool_name?: string;
  tool_input?: unknown;
  // Subagent-specific fields
  agent_type?: string;
}
