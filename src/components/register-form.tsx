"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const payload = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let data: { error?: string };
      try {
        data = await response.json();
      } catch {
        throw new Error(
          `Registration service returned an invalid response (${response.status}). Check the Vercel function logs and required environment variables.`,
        );
      }
      if (!response.ok) throw new Error(data.error ?? "Account could not be created.");
      const result = await signIn("credentials", {
        email: payload.email,
        password: payload.password,
        redirect: false,
      });
      if (result?.error) throw new Error("Account created. Sign in to continue.");
      router.push("/account/reservations");
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Account could not be created.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-medium text-slate-700">Full name
        <input required name="name" autoComplete="name" minLength={2} maxLength={100} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
      </label>
      <label className="block text-sm font-medium text-slate-700">Email
        <input required name="email" type="email" autoComplete="email" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
      </label>
      <label className="block text-sm font-medium text-slate-700">Password
        <input required name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
        <span className="mt-1 block text-xs text-slate-500">Use 12 to 72 characters.</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={submitting} className="h-11 w-full rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
        {submitting ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
