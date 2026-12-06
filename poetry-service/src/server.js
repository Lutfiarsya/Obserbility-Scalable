import "./tracing.js"; 
import express from "express";
import cors from "cors";
import { propagation, trace, ROOT_CONTEXT, SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { initRabbit, publishPoemUploaded } from "./publisher.js";
import * as db from "./db.js";

const tracer = trace.getTracer("poetry-service");
const app = express();

const CURRENT_USER_ID = "user-1";
const INTERNAL_TOKEN = process.env.INTERNAL_TOKEN ?? "dev-internal-secret";
const VALID_STATUS = ["pending", "published", "rejected"];

app.use(cors({ exposedHeaders: ["X-Trace-Id"] }));
app.use(express.json());

function withSpan(name, kind, fn, parentCtx) {
  const run = (span) => {
    try {
      return fn(span);
    } catch (err) {
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
      throw err;
    } finally {
      span.end();
    }
  };
  return parentCtx
    ? tracer.startActiveSpan(name, { kind }, parentCtx, run)
    : tracer.startActiveSpan(name, { kind }, run);
}



app.post("/poems", (req, res) => {
  try {
    withSpan("POST /poems", SpanKind.SERVER, (root) => {
      const body = req.body ?? {};
      const title = String(body.title ?? "").trim() || "Tanpa judul";
      const author = String(body.author ?? "").trim() || "Anonim";
      const content = String(body.content ?? "");

      const saved = withSpan("db.insert_poem", SpanKind.CLIENT, (s) => {
        s.setAttribute("db.system", "sqlite");
        return db.createPoem({
          id: `PM-${crypto.randomUUID()}`,
          authorId: CURRENT_USER_ID,
          author,
          title,
          content,
        });
      });

      root.setAttribute("poem.id", saved.id);
      publishPoemUploaded({
        poem_id: saved.id,
        title: saved.title,
        author: saved.author,
        content: saved.content,
      });

      // Untuk keperluan laporan: lihat di DevTools > Network > Response Headers
      res.setHeader("X-Trace-Id", root.spanContext().traceId);
      res.status(202).json({ status: "pending", poem_id: saved.id });
    });
  } catch (err) {
    res.status(500).json({ error: "Gagal mengunggah puisi" });
  }
});

// Feed beranda: hanya yang sudah terbit
app.get("/poems", (req, res) => res.json(db.listPublished()));

// Dashboard milik user
app.get("/me/poems", (req, res) => res.json(db.listByAuthor(CURRENT_USER_ID)));
app.get("/me/stats", (req, res) => res.json(db.statsByAuthor(CURRENT_USER_ID)));

app.get("/poems/:id", (req, res) => {
  const poem = db.getPoem(req.params.id);
  if (!poem) return res.status(404).json({ error: "Puisi tidak ditemukan" });
  res.json(poem);
});

// ---------- Internal (dipanggil moderation-service) ----------

app.patch("/internal/poems/:id/status", (req, res) => {
  if (req.get("x-internal-token") !== INTERNAL_TOKEN) {
    return res.status(403).json({ error: "Forbidden" });
  }
  // Lanjutkan trace dari consumer (extract traceparent dari header HTTP)
  const parentCtx = propagation.extract(ROOT_CONTEXT, req.headers);

  try {
    withSpan(
      "PATCH /internal/poems/:id/status",
      SpanKind.SERVER,
      (span) => {
        const { status, reason } = req.body ?? {};
        span.setAttribute("poem.id", req.params.id);
        span.setAttribute("poem.status", String(status));

        if (!VALID_STATUS.includes(status)) {
          return res.status(400).json({ error: "Status tidak valid" });
        }
        const ok = db.updateStatus(req.params.id, status, reason ?? null);
        if (!ok) return res.status(404).json({ error: "Puisi tidak ditemukan" });
        res.json({ ok: true });
      },
      parentCtx
    );
  } catch (err) {
    res.status(500).json({ error: "Gagal memperbarui status" });
  }
});

// JSON rusak -> balas JSON, bukan halaman HTML
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "JSON tidak valid" });
  }
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

await initRabbit();
app.listen(5000, () => console.log("poetry-service di http://localhost:5000"));