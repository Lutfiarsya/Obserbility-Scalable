import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-grpc";

process.env.OTEL_SERVICE_NAME ||= "moderation-service";

const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter({ url: "http://localhost:4317" }),
});

sdk.start();

process.on("SIGINT", async () => {
  await sdk.shutdown(); // flush span sebelum proses mati
  process.exit(0);
});