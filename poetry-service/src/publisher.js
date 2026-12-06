import amqp from "amqplib";
import { context, propagation, trace, SpanKind, SpanStatusCode } from "@opentelemetry/api";

const tracer = trace.getTracer("poetry-service");

export const QUEUE = "poem_events";
export const DLX = "poem_events_dlx";
export const DLQ = "poem_events_dlq";

let channel;

export async function initRabbit() {
  const conn = await amqp.connect("amqp://guest:guest@localhost:5672");
  channel = await conn.createChannel();


  await channel.assertExchange(DLX, "direct", { durable: true });
  await channel.assertQueue(DLQ, { durable: true });
  await channel.bindQueue(DLQ, DLX, QUEUE);

  
  await channel.assertQueue(QUEUE, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": DLX,
      "x-dead-letter-routing-key": QUEUE,
    },
  });
  console.log("RabbitMQ siap");
}

export function publishPoemUploaded(poem) {
  
  return tracer.startActiveSpan(
    "publish_poem_uploaded",
    { kind: SpanKind.PRODUCER },
    (span) => {
      try {
        span.setAttribute("messaging.system", "rabbitmq");
        span.setAttribute("messaging.destination.name", QUEUE);
        span.setAttribute("poem.id", poem.poem_id);

        // INJECT traceparent ke headers pesan
        const headers = {};
        propagation.inject(context.active(), headers);

        channel.sendToQueue(QUEUE, Buffer.from(JSON.stringify(poem)), {
          headers,
          contentType: "application/json",
          persistent: true,
        });
      } catch (err) {
        span.recordException(err);
        span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
        throw err;
      } finally {
        span.end();
      }
    }
  );
}