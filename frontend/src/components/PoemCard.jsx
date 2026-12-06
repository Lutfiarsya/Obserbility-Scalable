import { Link } from "react-router-dom";

export default function PoemCard({ poem }) {
  return (
    <Link
      to={`/poems/${poem.id}`}
      className="block rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200 transition hover:shadow-md hover:ring-indigo-200"
    >
      <h3 className="font-serif text-lg font-semibold">{poem.title}</h3>
      <p className="mt-1 text-xs text-stone-500">
        oleh {poem.author} · {new Date(poem.created_at).toLocaleDateString("id-ID")}
      </p>
      <p className="mt-3 line-clamp-4 whitespace-pre-line font-serif text-stone-700">
        {poem.content}
      </p>
    </Link>
  );
}