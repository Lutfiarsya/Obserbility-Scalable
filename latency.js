
import { writeFileSync, readFileSync } from "node:fs";

const argv = process.argv.slice(2);
const opt = {
  api: "http://localhost:5000",
  path: "/poems",
  jaeger: "http://127.0.0.1:16686",
  body: '{"title":"Puisi uji","content":"Isi puisi uji"}',
  "body-file": null,
  n: 30,
  "producer-name": null,
  "consumer-name": null,
  wait: 30,
  interval: 0.5,
  out: "poems_latency.csv",
};
for (let i = 0; i < argv.length; i++) {
  const k = argv[i].replace(/^-+/, "");
  const key = k === "n" ? "n" : k;
  if (!(key in opt)) { console.error(`Opsi tidak dikenal: ${argv[i]}`); process.exit(1); }
  opt[key] = typeof opt[key] === "number" ? Number(argv[++i]) : argv[++i];
}

if (opt["body-file"]) opt.body = readFileSync(opt["body-file"], "utf8");
opt.api = opt.api.replace(/\/$/, "");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = (s, key) => (s.tags || []).find((t) => t.key === key)?.value;

function pick(spans, kind, nameRe) {
  const c = nameRe
    ? spans.filter((s) => new RegExp(nameRe, "i").test(s.operationName))
    : spans.filter((s) => tag(s, "span.kind") === kind);
  return c.length ? c.reduce((a, b) => (b.startTime < a.startTime ? b : a)) : null;
}

async function fetchTrace(traceId) {
  const deadline = Date.now() + opt.wait * 1000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${opt.jaeger}/api/traces/${traceId}`);
      if (r.ok) {
        const data = (await r.json()).data;
        if (data?.length) {
          const spans = data[0].spans;
          const p = pick(spans, "producer", opt["producer-name"]);
          const c = pick(spans, "consumer", opt["consumer-name"]);
          if (p && c) return { spans, p, c };
        }
      }
    } catch { /* Jaeger belum siap / trace belum ada, coba lagi */ }
    await sleep(opt.interval * 1000);
  }
  return null;
}

function percentile(values, q) {
  const v = [...values].sort((a, b) => a - b);
  if (!v.length) return NaN;
  const k = ((v.length - 1) * q) / 100;
  const f = Math.floor(k);
  const c = Math.min(f + 1, v.length - 1);
  return v[f] + (v[c] - v[f]) * (k - f);
}

// 1) kirim N request
const traceIds = [];
for (let i = 1; i <= opt.n; i++) {
  let res;
  try {
    res = await fetch(opt.api + opt.path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: opt.body,
    });
  } catch (e) {
    console.error(`Gagal connect ke ${opt.api + opt.path}: ${e.cause?.code || e.message}`);
    console.error("Cek port (docker ps) atau coba 127.0.0.1 alih-alih localhost.");
    process.exit(1);
  }
  const tid = res.headers.get("x-trace-id");
  if (!tid) {
    console.error(`Request #${i} (HTTP ${res.status}) tidak punya header X-Trace-Id`);
    process.exit(1);
  }
  traceIds.push(tid);
  console.log(`[${String(i).padStart(2, "0")}/${opt.n}] HTTP ${res.status} trace=${tid}`);
}
if (new Set(traceIds).size !== traceIds.length) {
  console.error("Ada Trace ID duplikat!");
  process.exit(1);
}

const metrics = ["total_ms", "producer_ms", "queue_ms", "consumer_ms"];
const rows = [];
for (let i = 0; i < traceIds.length; i++) {
  const tid = traceIds[i];
  const t = await fetchTrace(tid);
  if (!t) {
    console.log(`[${i + 1}] SKIP ${tid}: span producer/consumer tidak ditemukan dalam ${opt.wait}s`);
    continue;
  }
  const { spans, p, c } = t;
  const start = Math.min(...spans.map((s) => s.startTime));
  const end = Math.max(...spans.map((s) => s.startTime + s.duration));
  rows.push({
    no: i + 1,
    trace_id: tid,
    total_ms: (end - start) / 1000,
    producer_ms: p.duration / 1000,
    queue_ms: (c.startTime - (p.startTime + p.duration)) / 1000,
    consumer_ms: c.duration / 1000,
  });
}
if (!rows.length) {
  console.error("Tidak ada trace lengkap. Cek --producer-name/--consumer-name atau tag span.kind.");
  process.exit(1);
}

console.table(
  rows.map((r) => ({
    no: r.no,
    trace_id: r.trace_id,
    ...Object.fromEntries(metrics.map((m) => [m, +r[m].toFixed(2)])),
  }))
);
const csv = ["no,trace_id," + metrics.join(",")]
  .concat(rows.map((r) => [r.no, r.trace_id, ...metrics.map((m) => r[m].toFixed(3))].join(",")))
  .join("\n");
writeFileSync(opt.out, csv + "\n");

console.log(`\nPersentil dari ${rows.length} trace (ms):`);
console.table(
  Object.fromEntries(
    metrics.map((m) => {
      const v = rows.map((r) => r[m]);
      return [m, { P50: +percentile(v, 50).toFixed(2), P95: +percentile(v, 95).toFixed(2), P99: +percentile(v, 99).toFixed(2) }];
    })
  )
);
console.log(`CSV disimpan di ${opt.out}`);