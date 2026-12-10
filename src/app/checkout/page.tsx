import Link from "next/link";
import { ArrowLeft, Pill } from "lucide-react";
import { CartButton } from "@/components/cart-button";
import { Checkout } from "@/components/checkout";

export const metadata = {
  title: "Review your cart | MediLink",
};

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-[#f7faf9]">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-700 text-white"><Pill size={19} /></span>
            <span className="text-lg font-bold tracking-tight text-slate-900">medi<span className="text-emerald-700">link</span></span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/search" className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-800"><ArrowLeft size={16} /> Search</Link>
            <CartButton />
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-4xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
        <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Your cart</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Review and request a hold.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Medicines from different branches become separate reservation requests. You will be asked to sign in if you are not already.</p>
        <Checkout />
      </section>
    </main>
  );
}
