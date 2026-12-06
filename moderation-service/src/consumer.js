import "./tracing.js"; // HARUS import pertama
import amqp from "amqplib";
import {
  context,
  propagation,
  trace,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
} from "@opentelemetry/api";
import { log } from "./logger.js";

const tracer = trace.getTracer("moderation-service");

const QUEUE = "poem_events";
const DLX = "poem_events_dlx";
const DLQ = "poem_events_dlq";

const POETRY_API = process.env.POETRY_API ?? "http://localhost:5000";
const INTERNAL_TOKEN = process.env.INTERNAL_TOKEN ?? "dev-internal-secret";
const BANNED_WORDS = ["spam", "judi", "kasar"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Error karena isi puisi melanggar aturan (beda dengan error infrastruktur)
class ModerationError extends Error {}

function moderate(poem) {
  if (!poem.content || poem.content.trim() === "") {
    throw new ModerationError("Isi puisi kosong");
  }
  const found = BANNED_WORDS.find((w) => poem.content.toLowerCase().includes(w));
  if (found) {
    throw new ModerationError(`Mengandung kata terlarang: ${found}`);
  }
}

// Kabari poetry-service, traceparent diinject ke header HTTP
async function updateStatus(poemId, status, reason = null) {
  return tracer.startActiveSpan(
    "update_poem_status",
    { kind: SpanKind.CLIENT },
    async (span) => {
      try {
        span.setAttribute("poem.id", poemId);
        span.setAttribute("poem.status", status);

        const headers = {
          "Content-Type": "application/json",
          "x-internal-token": INTERNAL_TOKEN,
        };
        propagation.inject(context.active(), headers);

        const res = await fetch(`${POETRY_API}/internal/poems/${poemId}/status`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ status, reason }),
        });
        if (!res.ok) throw new Error(`Update status gagal (${res.status})`);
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

async function handleMessage(channel, msg) {
  
  const headers = msg.properties.headers ?? {};
  const parentCtx = propagation.extract(ROOT_CONTEXT, headers);

  await tracer.startActiveSpan(
    "process_poem_uploaded",
    { kind: SpanKind.CONSUMER },
    parentCtx,
    async (span) => {
      let poem;
      try {
        poem = JSON.parse(msg.content.toString());
        span.setAttribute("messaging.system", "rabbitmq");
        span.setAttribute("messaging.destination.name", QUEUE);
        span.setAttribute("poem.id", poem.poem_id);

        log("INFO", "Menerima puisi", { poem_id: poem.poem_id, title: poem.title });

        await sleep(2000); 
        moderate(poem);

        await updateStatus(poem.poem_id, "published");
        log("INFO", "Puisi lolos moderasi dan terbit", { poem_id: poem.poem_id });
        channel.ack(msg);
      } catch (err) {
        span.recordException(err);
        span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
        log("ERROR", `Gagal memproses puisi: ${err.message}`, { poem_id: poem?.poem_id });

        
        if (err instanceof ModerationError) {
          try {
            await updateStatus(poem.poem_id, "rejected", err.message);
          } catch (e) {
            log("ERROR", `Gagal update status rejected: ${e.message}`);
          }
        }
        channel.nack(msg, false, false); // re queue false > input DLQ
      } finally {
        span.end();
      }
    }
  );
}

async function main() {
  const conn = await amqp.connect("amqp://guest:guest@localhost:5672");
  const channel = await conn.createChannel();

  // Deklarasi harus SAMA persis dengan di poetry-service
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

  console.log("moderation-service siap, menunggu pesan...");

  channel.consume(QUEUE, (msg) => {
    if (msg) handleMessage(channel, msg);
  });
}

main().catch((err) => {
  console.error("Consumer gagal start:", err);
  process.exit(1);
});