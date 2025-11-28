/**
 * Claude Agent SDK OpenTelemetry Hooks - Public API
 *
 * This library provides automatic OpenTelemetry tracing for Claude Agent SDK applications
 * using declarative hooks. The host application initializes OpenTelemetry SDK and this
 * library uses the shared tracer instance.
 *
 * @example
 * ```typescript
 * import { initializeOtelHooks } from 'claude-agent-sdk-opentelemetry-hooks';
 * import { NodeSDK } from '@opentelemetry/sdk-node';
 * import { ConsoleSpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-node';
 *
 * const sdk = new NodeSDK({
 *   spanProcessors: [
 *     new SimpleSpanProcessor(new ConsoleSpanExporter())
 *   ]
 * });
 *
 * sdk.start();
 *
 * const otelHooks = initializeOtelHooks();
 * console.log('OpenTelemetry hooks initialized');
 * ```
 */

import { trace } from '@opentelemetry/api';
import type { Tracer } from '@opentelemetry/api';
import { setTracer, isTracerInitialized } from './tracer-registry.ts';

/**
 * Configuration options for OpenTelemetry hooks
 */
export interface OtelHooksConfig {
  /**
   * Custom tracer instance to use
   * If not provided, uses the global tracer with default name
   */
  tracer?: Tracer;

  /**
   * Custom state directory pattern (advanced)
   * Default: /tmp/claude-otel-{session_id}
   */
  stateDir?: string;
}

/**
 * Return value from initializeOtelHooks()
 */
export interface OtelHooksInstance {
  /**
   * The tracer instance being used
   */
  tracer: Tracer;

  /**
   * Get the state directory path for a given session ID
   */
  getStateDir: (sessionId: string) => string;

  /**
   * Check if hooks are initialized
   */
  isInitialized: () => boolean;
}

/**
 * Initialize OpenTelemetry hooks for Claude Agent SDK
 *
 * Must be called after OpenTelemetry SDK is initialized (sdk.start())
 * and before any agent queries are executed.
 *
 * @param config Optional configuration
 * @returns Instance with tracer and utility methods
 *
 * @example
 * ```typescript
 * const sdk = new NodeSDK({ ... });
 * sdk.start();
 *
 * const otelHooks = initializeOtelHooks();
 * console.log('Hooks initialized:', otelHooks.isInitialized());
 * ```
 */
export function initializeOtelHooks(config?: OtelHooksConfig): OtelHooksInstance {
  const tracer = config?.tracer || trace.getTracer('claude-agent-sdk', '1.0.0');

  setTracer(tracer);

  const stateDir = config?.stateDir || '/tmp/claude-otel-{session_id}';

  return {
    tracer,
    getStateDir: (sessionId: string) => stateDir.replace('{session_id}', sessionId),
    isInitialized: isTracerInitialized,
  };
}

// Re-export types from tracer-registry
export { isTracerInitialized } from './tracer-registry.ts';
