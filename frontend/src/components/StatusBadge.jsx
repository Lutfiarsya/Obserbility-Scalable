const STATUS = {
  pending: { label: "Sedang ditinjau", style: "bg-amber-100 text-amber-800" },
  published: { label: "Terbit", style: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "Ditolak", style: "bg-rose-100 text-rose-800" },
};

export default function StatusBadge({ status }) {
  const s = STATUS[status] ?? STATUS.pending;
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${s.style}`}>
      {s.label}
    </span>
  );
}