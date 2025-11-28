/**
 * Utility functions for file I/O and data handling
 */

import { readFile, writeFile, mkdir, rm } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import type { TraceState, SpanState, HookInput } from './types.ts';

/**
 * Read JSON data from stdin
 */
export async function readStdin(): Promise<HookInput> {
  return new Promise((resolve, reject) => {
    let data = '';

    process.stdin.setEncoding('utf8');

    process.stdin.on('data', (chunk) => {
      data += chunk;
    });

    process.stdin.on('end', () => {
      try {
        const parsed = JSON.parse(data);
        resolve(parsed as HookInput);
      } catch (error) {
        reject(new Error(`Failed to parse stdin JSON: ${(error as Error).message}`));
      }
    });

    process.stdin.on('error', (error) => {
      reject(new Error(`Failed to read stdin: ${error.message}`));
    });
  });
}

/**
 * Get the state directory path for a session
 */
export function getStateDir(sessionId: string): string {
  return `/tmp/claude-otel-${sessionId}`;
}

/**
 * Get the trace state file path
 */
export function getTraceStatePath(sessionId: string): string {
  return join(getStateDir(sessionId), 'trace.json');
}

/**
 * Get the span state file path
 */
export function getSpanStatePath(sessionId: string, spanId: string): string {
  return join(getStateDir(sessionId), 'spans', `${spanId}.json`);
}

/**
 * Create state directory structure
 */
export async function createStateDir(sessionId: string): Promise<void> {
  const stateDir = getStateDir(sessionId);
  await mkdir(stateDir, { recursive: true });
  await mkdir(join(stateDir, 'spans'), { recursive: true });
}

/**
 * Check if state directory exists
 */
export function stateDirExists(sessionId: string): boolean {
  return existsSync(getStateDir(sessionId));
}

/**
 * Write trace state to file
 */
export async function writeTraceState(sessionId: string, state: TraceState): Promise<void> {
  const path = getTraceStatePath(sessionId);
  await writeFile(path, JSON.stringify(state, null, 2), 'utf-8');
}

/**
 * Read trace state from file
 */
export async function readTraceState(sessionId: string): Promise<TraceState | null> {
  const path = getTraceStatePath(sessionId);

  if (!existsSync(path)) {
    return null;
  }

  try {
    const data = await readFile(path, 'utf-8');
    return JSON.parse(data) as TraceState;
  } catch (error) {
    console.error(`[claude-otel-hooks] Failed to read trace state: ${(error as Error).message}`);
    return null;
  }
}

/**
 * Write span state to file
 */
export async function writeSpanState(sessionId: string, spanId: string, state: SpanState): Promise<void> {
  const path = getSpanStatePath(sessionId, spanId);
  await writeFile(path, JSON.stringify(state, null, 2), 'utf-8');
}

/**
 * Read span state from file
 */
export async function readSpanState(sessionId: string, spanId: string): Promise<SpanState | null> {
  const path = getSpanStatePath(sessionId, spanId);

  if (!existsSync(path)) {
    return null;
  }

  try {
    const data = await readFile(path, 'utf-8');
    return JSON.parse(data) as SpanState;
  } catch (error) {
    console.error(`[claude-otel-hooks] Failed to read span state: ${(error as Error).message}`);
    return null;
  }
}

/**
 * Delete span state file
 */
export async function deleteSpanState(sessionId: string, spanId: string): Promise<void> {
  const path = getSpanStatePath(sessionId, spanId);

  if (existsSync(path)) {
    await rm(path, { force: true });
  }
}

/**
 * Remove entire state directory
 */
export async function removeStateDir(sessionId: string): Promise<void> {
  const stateDir = getStateDir(sessionId);

  if (existsSync(stateDir)) {
    await rm(stateDir, { recursive: true, force: true });
  }
}

/**
 * Generate a random ID for traces/spans
 */
export function generateId(length: number = 16): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/**
 * Truncate a string to a maximum length
 */
export function truncate(value: unknown, maxLength: number = 1000): string {
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
}

/**
 * Get current timestamp in milliseconds
 */
export function now(): number {
  return Date.now();
}
