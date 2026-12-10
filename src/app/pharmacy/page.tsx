import Link from "next/link";
import { ArrowLeft, BadgeCheck, Store } from "lucide-react";
import { PharmacyApplicationForm } from "@/components/pharmacy-application-form";

export default function PharmacyPage() {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">medi<span className="text-emerald-700">link</span></Link>
          <Link href="/" className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} /> Home</Link>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:py-16">
        <div>
          <span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800"><Store size={23} /></span>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Pharmacy partners</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-slate-950">Bring your stock closer to your community.</h1>
          <p className="mt-4 text-sm leading-7 text-slate-600">Register your pharmacy and first branch. Our team reviews the licence before your inventory appears to customers.</p>
          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-white p-4">
            <BadgeCheck size={18} className="mt-0.5 shrink-0 text-emerald-700" />
            <p className="text-sm leading-6 text-slate-600">Applications remain private until approved. Only verified, recently checked stock is presented as confirmed availability.</p>
          </div>
          <Link href="/pharmacy/dashboard" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 hover:underline">
            Already a partner? Open your dashboard →
          </Link>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-950">Apply to join MediLink</h2>
          <p className="mt-2 text-sm text-slate-600">Create your login and submit the pharmacy details in one step. Once approved, sign in with that email and password.</p>
          <PharmacyApplicationForm />
        </div>
      </section>
    </main>
  );
}
