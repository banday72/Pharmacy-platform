import Link from "next/link";
import { ArrowLeft, Pill } from "lucide-react";
import { CartButton } from "@/components/cart-button";
import { NotificationList } from "@/components/notification-list";

export default function NotificationsPage() {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white"><Pill size={18} /></span>
            <span className="text-lg font-bold text-slate-900">medi<span className="text-emerald-700">link</span></span>
          </Link>
          <div className="flex items-center gap-1">
            <CartButton />
            <Link href="/account/reservations" className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} /> Reservations</Link>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Your account</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">Notifications</h1>
        <p className="mt-3 text-sm text-slate-600">Approvals and reservation decisions are recorded here.</p>
        <NotificationList />
      </section>
    </main>
  );
}
