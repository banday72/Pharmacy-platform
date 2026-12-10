import Link from "next/link";
import { BadgeCheck, MapPin, MessageCircle, Pill, ShieldCheck, Store } from "lucide-react";
import { MedicineSearch } from "@/components/medicine-search";
import { CartButton } from "@/components/cart-button";

const benefits = [
  {
    icon: MapPin,
    title: "Pharmacy stock, not guesswork",
    description: "See which registered branches list the medicine and when stock was checked.",
  },
  {
    icon: BadgeCheck,
    title: "The right medicine",
    description: "Compare strength and dosage form, not just similar-sounding names.",
  },
  {
    icon: MessageCircle,
    title: "A pharmacist in reach",
    description: "Contact a pharmacy directly or request a short, confirmed hold.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="MediLink home">
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-700 text-white shadow-sm">
            <Pill size={21} strokeWidth={2.2} />
          </span>
          <span className="text-xl font-bold tracking-tight text-slate-900">medi<span className="text-emerald-700">link</span></span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-6">
          <Link href="/search" className="hidden text-sm font-medium text-slate-600 transition hover:text-emerald-800 sm:block">
            Find medicine
          </Link>
          <CartButton />
          <Link href="/account/sign-in" className="rounded-full px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-white">
            Sign in
          </Link>
          <Link href="/pharmacy" className="rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">
            For pharmacies
          </Link>
        </nav>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-8 lg:pb-28 lg:pt-20">
        <div className="relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white/80 px-3.5 py-2 text-xs font-semibold tracking-wide text-emerald-800 shadow-sm">
            <span className="size-2 rounded-full bg-emerald-500" />
            A clearer way to find your medicine
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.04] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-7xl">
            Medicine, <span className="text-emerald-700">within reach.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Search nearby pharmacies, compare verified availability, and spend less time calling around.
          </p>
          <MedicineSearch />
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} className="text-emerald-700" /> Pharmacy-confirmed reservations</span>
            <span className="inline-flex items-center gap-1.5"><BadgeCheck size={15} className="text-emerald-700" /> Verified medicine catalogue</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
          <div className="absolute -right-10 -top-14 size-64 rounded-full bg-emerald-200/50 blur-3xl" />
          <div className="absolute -bottom-16 -left-12 size-64 rounded-full bg-sky-100 blur-3xl" />
          <div className="relative rounded-[2rem] border border-white bg-white/80 p-4 shadow-[0_32px_90px_-40px_rgba(16,69,57,.28)] backdrop-blur sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-sm font-bold text-slate-900">Your pharmacy search</p>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} /> Results depend on your medicine</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">Verified stock only</span>
            </div>
            <div className="my-4 rounded-2xl border border-dashed border-slate-200 bg-[#fbfdfc] px-5 py-8 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><Pill size={20} /></span>
              <p className="mt-3 text-sm font-semibold text-slate-900">Start with a medicine name</p>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">We’ll show matching strengths and dosage forms, then list pharmacies whose stock has been recently verified.</p>
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#f3f8f6] p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-white text-emerald-700"><Store size={18} /></span>
                <div>
                  <p className="text-xs font-semibold text-slate-800">Stock freshness matters</p>
                  <p className="mt-1 text-[11px] text-slate-500">Older counts are clearly marked</p>
                </div>
              </div>
              <BadgeCheck size={17} className="text-emerald-800" />
            </div>
          </div>
          <div className="absolute -bottom-7 right-5 hidden items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-lg sm:flex">
            <span className="grid size-9 place-items-center rounded-full bg-emerald-100 text-emerald-800"><ShieldCheck size={17} /></span>
            <div><p className="text-xs font-bold text-slate-900">Verified before you go</p><p className="mt-1 text-[10px] text-slate-500">Availability is freshness-labelled</p></div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-100 bg-white/75">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-11 sm:grid-cols-3 sm:px-8 lg:gap-12 lg:py-14">
          {benefits.map(({ icon: Icon, title, description }) => (
            <article key={title} className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><Icon size={20} /></span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">{title}</h2>
                <p className="mt-2 max-w-xs text-sm leading-6 text-slate-600">{description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p>MediLink. Availability is confirmed by each pharmacy.</p>
        <p>Not a substitute for advice from a qualified healthcare professional.</p>
      </footer>
    </main>
  );
}
