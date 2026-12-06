import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { getPoem } from "../api/api";

export default function PoemDetail() {
  const { id } = useParams();
  const [poem, setPoem] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    getPoem(id).then(setPoem).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="text-center text-rose-600">{error}</p>;
  if (!poem) return <p className="text-center text-stone-500">Memuat...</p>;

  return (
    <article className="mx-auto max-w-2xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-stone-200">
      <Link to="/" className="text-sm text-stone-500 hover:text-stone-800">← Kembali</Link>
      <h1 className="mt-4 font-serif text-3xl font-semibold">{poem.title}</h1>
      <div className="mt-2 flex items-center gap-3 text-sm text-stone-500">
        <span>oleh {poem.author}</span>
        <span>·</span>
        <span>{new Date(poem.created_at).toLocaleDateString("id-ID")}</span>
        {poem.status !== "published" && <StatusBadge status={poem.status} />}
      </div>
      <p className="mt-6 whitespace-pre-line font-serif text-lg leading-relaxed text-stone-800">
        {poem.content}
      </p>
    </article>
  );
}