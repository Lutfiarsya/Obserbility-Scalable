import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PoemCard from "../components/PoemCard";
import { getPublishedPoems } from "../api/api";

export default function Home() {
  const [poems, setPoems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    getPublishedPoems().then(setPoems).catch((e) => setError(e.message));
  }, []);

  return (
    <section>
      <div className="mb-8 text-center">
        <h1 className="font-serif text-3xl font-semibold">Puisi Terbaru</h1>
        <p className="mt-1 text-stone-500">Kumpulan puisi dari para penulis</p>
      </div>

      {error && <p className="text-center text-rose-600">{error}</p>}
      {!poems && !error && <p className="text-center text-stone-500">Memuat...</p>}

      {poems?.length === 0 && (
        <div className="rounded-2xl bg-white p-10 text-center ring-1 ring-stone-200">
          <p className="text-stone-500">Belum ada puisi yang terbit.</p>
          <Link to="/upload" className="mt-3 inline-block font-medium text-indigo-600 hover:underline">
            Jadi yang pertama menulis →
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {poems?.map((p) => <PoemCard key={p.id} poem={p} />)}
      </div>
    </section>
  );
}