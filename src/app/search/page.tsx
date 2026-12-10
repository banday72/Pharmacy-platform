import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Pill } from "lucide-react";
import { SearchResults } from "@/components/search-results";
import { MedicineSearch } from "@/components/medicine-search";
import { CartButton } from "@/components/cart-button";

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

export default function SearchPage({ searchParams }: SearchPageProps) {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white"><Pill size={19} /></span>
            <span className="text-lg font-bold tracking-tight text-slate-900">medi<span className="text-emerald-700">link</span></span>
          </Link>
          <div className="flex items-center gap-1">
            <CartButton />
            <Link href="/" className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} /> Home</Link>
          </div>
        </div>
      </header>
      <Suspense fallback={<div className="mx-auto max-w-6xl px-5 py-14 text-sm text-slate-500 sm:px-8">Preparing medicine search…</div>}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SearchContent({ searchParams }: SearchPageProps) {
  const { q = "" } = await searchParams;

  return (
    <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
      <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Medicine finder</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Find the right medicine.</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Search by brand or generic name. Always check the strength and form with your pharmacist before reserving.</p>
      <div className="max-w-2xl"><MedicineSearch /></div>
      <SearchResults key={q} query={q} />
    </section>
  );
}
