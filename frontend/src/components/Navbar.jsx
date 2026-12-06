import { Link, NavLink } from "react-router-dom";

const link = ({ isActive }) =>
  `text-sm font-medium transition ${
    isActive ? "text-indigo-600" : "text-stone-600 hover:text-stone-900"
  }`;

export default function Navbar() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link to="/" className="font-serif text-xl font-semibold text-stone-800">
          Puisi<span className="text-indigo-600">Kita</span>
        </Link>
        <div className="flex items-center gap-5">
          <NavLink to="/" end className={link}>Beranda</NavLink>
          <NavLink to="/dashboard" className={link}>Dashboard</NavLink>
          <Link
            to="/upload"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Tulis Puisi
          </Link>
        </div>
      </nav>
    </header>
  );
}