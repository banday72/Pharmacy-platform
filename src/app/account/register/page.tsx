import Link from "next/link";
import { Pill } from "lucide-react";
import { RegisterForm } from "@/components/register-form";

export default function RegisterPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f7faf9] px-5 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mx-auto mb-8 flex w-fit items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-emerald-700 text-white"><Pill size={20} /></span>
          <span className="text-xl font-bold text-slate-900">medi<span className="text-emerald-700">link</span></span>
        </Link>
        <section className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[.15em] text-emerald-800">Get started</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Create your account</h1>
          <p className="mt-2 text-sm text-slate-600">One account for finding medicine and managing reservations.</p>
          <RegisterForm />
          <p className="mt-6 text-center text-sm text-slate-600">Already registered? <Link href="/account/sign-in" className="font-semibold text-emerald-800 hover:underline">Sign in</Link></p>
        </section>
      </div>
    </main>
  );
}
