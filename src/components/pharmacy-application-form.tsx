"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";

export function PharmacyApplicationForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError(false);
    setSubmitting(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = Object.fromEntries(data.entries());
    for (const optionalField of ["region", "postalCode"]) {
      if (payload[optionalField] === "") delete payload[optionalField];
    }
    const email = String(payload.email ?? "");

    try {
      const response = await fetch("/api/pharmacies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Application could not be submitted.");
      }
      setLoginEmail(email);
      setSubmitted(true);
      form.reset();
    } catch (submissionError) {
      setError(true);
      setMessage(
        submissionError instanceof Error ? submissionError.message : "Application could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label="Your name" name="contactName" required autoComplete="name" />
        <Field label="Pharmacy name" name="name" required />
        <Field label="Licence number" name="licenseNumber" required />
        <Field label="Contact phone" name="phone" type="tel" required autoComplete="tel" />
        <Field label="Login email" name="email" type="email" required autoComplete="email" />
        <Field
          label="Password (min 12 characters)"
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={72}
          autoComplete="new-password"
        />
        <Field label="First branch name" name="branchName" required />
        <Field label="City" name="city" required />
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Street address
          <input required name="address" minLength={5} maxLength={250} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
        </label>
        <Field label="Region / state" name="region" />
        <Field label="Postal code" name="postalCode" />
        {message && error && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">
            {message}
          </div>
        )}
        <button disabled={submitting} className="h-11 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 sm:col-span-2">
          {submitting ? "Submitting…" : "Submit for verification"}
        </button>
      </form>

      {submitted && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-7">
            <CheckCircle2 className="text-emerald-600" size={36} />
            <h3 className="mt-3 text-xl font-bold text-slate-950">Application submitted</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your account is ready. Once an administrator approves your pharmacy, sign in at the MediLink sign-in page with
              <span className="font-semibold text-slate-900"> {loginEmail || "your email"} </span>
              and the password you just chose to manage your stock and reservations.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Link
                href="/account/sign-in"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Go to sign-in
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:border-emerald-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  name,
  type = "text",
  required = false,
  minLength,
  maxLength = 120,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  autoComplete?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">{label}
      <input
        name={name}
        type={type}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        autoComplete={autoComplete}
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
      />
    </label>
  );
}
