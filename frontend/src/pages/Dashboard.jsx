import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { getMyPoems, getMyStats } from "../api/api";

const CARDS = [
  { key: "total", label: "Total", style: "text-stone-800" },
  { key: "published", label: "Terbit", style: "text-emerald-600" },
  { key: "pending", label: "Ditinjau", style: "text-amber-600" },
  { key: "rejected", label: "Ditolak", style: "text-rose-600" },
];

export default function Dashboard() {
  const [poems, setPoems] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([getMyPoems(), getMyStats()]);
      setPoems(p);
      setStats(s);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <section>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-serif text-3xl font-semibold">Dashboard</h1>
        <Link to="/upload" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
          + Puisi baru
        </Link>
      </div>

      {error && <p className="mb-4 text-rose-600">{error}</p>}

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CARDS.map((c) => (
          <div key={c.key} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
            <p className="text-xs uppercase tracking-wide text-stone-500">{c.label}</p>
            <p className={`mt-1 text-3xl font-semibold ${c.style}`}>{stats?.[c.key] ?? "–"}</p>
          </div>
        ))}
      </div>

      <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-stone-500">Puisi saya</h2>

      {!poems && !error && <p className="text-stone-500">Memuat...</p>}
      {poems?.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-200">
          Kamu belum menulis puisi.
        </div>
      )}

      <ul className="space-y-3">
        {poems?.map((p) => (
          <li key={p.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <Link to={`/poems/${p.id}`} className="font-serif text-lg font-semibold hover:text-indigo-600">
                  {p.title}
                </Link>
                <p className="text-xs text-stone-500">
                  {new Date(p.created_at).toLocaleString("id-ID")}
                </p>
              </div>
              <StatusBadge status={p.status} />
            </div>
            {p.status === "rejected" && p.reject_reason && (
              <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                Alasan: {p.reject_reason}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}