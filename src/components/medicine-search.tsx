"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";

export function MedicineSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    if (value.length < 2) return;
    router.push(`/search?q=${encodeURIComponent(value)}`);
  }

  return (
    <form onSubmit={submit} className="mt-9 flex max-w-xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_14px_45px_-30px_rgba(15,54,45,.28)] focus-within:border-emerald-300 focus-within:ring-4 focus-within:ring-emerald-100">
      <Search size={20} className="ml-3 shrink-0 text-emerald-800" />
      <label htmlFor="medicine-query" className="sr-only">Medicine name or active ingredient</label>
      <input
        id="medicine-query"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Medicine, brand or active ingredient"
        className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
        maxLength={100}
      />
      <button type="submit" className="h-12 shrink-0 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">
        Search
      </button>
    </form>
  );
}
