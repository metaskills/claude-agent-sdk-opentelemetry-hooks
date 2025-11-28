/**
 * Shared tracer registry for OpenTelemetry hooks
 *
 * This singleton stores the tracer instance initialized by the host application.
 * Hook scripts access this shared tracer instead of creating their own isolated instances.
 */

import type { Tracer } from '@opentelemetry/api';

let sharedTracer: Tracer | null = null;

/**
 * Set the shared tracer instance
 * Called by initializeOtelHooks() in the host application
 */
export function setTracer(tracer: Tracer): void {
  sharedTracer = tracer;
}

/**
 * Get the shared tracer instance
 * Used by TraceManager in hook scripts
 *
 * @throws Error if tracer not initialized
 */
export function getTracer(): Tracer {
  if (!sharedTracer) {
    throw new Error(
      'Tracer not initialized. Call initializeOtelHooks() in your host application before using hooks.'
    );
  }
  return sharedTracer;
}

/**
 * Check if tracer is initialized
 */
export function isTracerInitialized(): boolean {
  return sharedTracer !== null;
}
