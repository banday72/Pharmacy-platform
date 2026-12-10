import Link from "next/link";
import { ArrowLeft, Bell, Store } from "lucide-react";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";
import { SignOutButton } from "@/components/sign-out-button";

export default function PharmacyDashboardPage() {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white">
              <Store size={18} />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              medi<span className="text-emerald-700">link</span>{" "}
              <span className="text-sm font-semibold text-slate-400">pharmacy</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/account/notifications"
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-800"
            >
              <Bell size={16} /> Alerts
            </Link>
            <Link
              href="/pharmacy"
              className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-emerald-800"
            >
              <ArrowLeft size={16} /> Application
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Pharmacy operations</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Your dashboard</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
          Manage branch stock and respond to reservation requests. Only stock you verify here is shown to customers.
        </p>

        <PharmacyDashboard />
      </section>
    </main>
  );
}
