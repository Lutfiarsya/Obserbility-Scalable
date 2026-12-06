import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { uploadPoem } from "../api/api";

const inputClass =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 placeholder:text-stone-400 " +
  "focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

export default function Upload() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", author: "", content: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await uploadPoem(form);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 font-serif text-3xl font-semibold">Tulis Puisi</h1>
      <p className="mb-6 text-stone-500">
        Puisimu akan ditinjau sebelum terbit di beranda.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200">
        <div>
          <label className="mb-1 block text-sm font-medium">Judul</label>
          <input name="title" required value={form.title} onChange={handleChange}
            placeholder="Senja di Malioboro" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Nama penulis</label>
          <input name="author" required value={form.author} onChange={handleChange}
            placeholder="Namamu" className={inputClass} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Isi puisi</label>
          <textarea name="content" required rows={8} value={form.content} onChange={handleChange}
            placeholder="Tulis puisimu di sini..." className={`${inputClass} resize-y font-serif`} />
        </div>

        {error && (
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>
        )}

        <button type="submit" disabled={loading}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60">
          {loading ? "Mengirim..." : "Kirim untuk ditinjau"}
        </button>
      </form>
    </div>
  );
}