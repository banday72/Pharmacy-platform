import Link from "next/link";
import { ArrowLeft, MessageCircle, ShieldCheck } from "lucide-react";
import { AdminWhatsApp } from "@/components/admin-whatsapp";
import { SignOutButton } from "@/components/sign-out-button";

export default function AdminWhatsAppPage() {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white">
              <ShieldCheck size={18} />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              medi<span className="text-emerald-700">link</span>{" "}
              <span className="text-sm font-semibold text-slate-400">admin</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/pharmacies"
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-800"
            >
              Pharmacies
            </Link>
            <Link
              href="/admin/medicines"
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-800"
            >
              Medicines
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-800"
            >
              <ArrowLeft size={16} /> Home
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">
          <MessageCircle size={14} /> Platform operations
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">WhatsApp handoffs</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
          Conversations where the assistant could not safely answer. Image messages and ambiguous medicine names wait here
          for a pharmacist.
        </p>

        <AdminWhatsApp />
      </section>
    </main>
  );
}
