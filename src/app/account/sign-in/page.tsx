import Link from "next/link";
import { Pill } from "lucide-react";
import { SignInForm } from "@/components/sign-in-form";

export default function SignInPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7faf9] px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-700 text-white"><Pill size={20} /></span>
          <span className="text-xl font-bold text-slate-900">medi<span className="text-emerald-700">link</span></span>
        </Link>
        <section className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Welcome back</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Sign in to MediLink</h1>
          <p className="mt-2 text-sm text-slate-600">View your reservations or manage your pharmacy.</p>
          <SignInForm />
          <p className="mt-6 text-center text-sm text-slate-600">New to MediLink? <Link href="/account/register" className="font-semibold text-emerald-800 hover:underline">Create an account</Link></p>
        </section>
      </div>
    </main>
  );
}
