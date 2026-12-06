import { trace } from "@opentelemetry/api";

// Log JSON terstruktur, trace_id & span_id save in active span
export function log(level, message, data = {}) {
  const span = trace.getActiveSpan();
  const ctx = span?.spanContext();
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      message,
      trace_id: ctx?.traceId ?? null,
      span_id: ctx?.spanId ?? null,
      data,
    })
  );
}