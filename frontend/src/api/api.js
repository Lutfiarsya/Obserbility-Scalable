const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

async function request(path, options) {
  const res = await fetch(`${API_URL}${path}`, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Terjadi kesalahan (${res.status})`);
  }
  return res.json();
}

export const uploadPoem = (poem) =>
  request("/poems", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(poem),
  });

export const getPublishedPoems = () => request("/poems");
export const getPoem = (id) => request(`/poems/${id}`);
export const getMyPoems = () => request("/me/poems");
export const getMyStats = () => request("/me/stats");