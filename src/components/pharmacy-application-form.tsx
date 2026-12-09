"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function PharmacyApplicationForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = Object.fromEntries(data.entries());
    for (const optionalField of ["email", "region", "postalCode"]) {
      if (payload[optionalField] === "") delete payload[optionalField];
    }

    try {
      const response = await fetch("/api/pharmacies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (response.status === 401) {
        setError(true);
        setMessage("Sign in before submitting your application.");
      } else if (!response.ok) {
        throw new Error(result.error ?? "Application could not be submitted.");
      } else {
        setError(false);
        setMessage("Application submitted. Your pharmacy will remain hidden until an administrator verifies it.");
        form.reset();
      }
    } catch (submissionError) {
      setError(true);
      setMessage(submissionError instanceof Error ? submissionError.message : "Application could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
      <Field label="Pharmacy name" name="name" required />
      <Field label="Licence number" name="licenseNumber" required />
      <Field label="Contact phone" name="phone" type="tel" required />
      <Field label="Contact email" name="email" type="email" />
      <Field label="First branch name" name="branchName" required />
      <Field label="City" name="city" required />
      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Street address
        <input required name="address" minLength={5} maxLength={250} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
      </label>
      <Field label="Region / state" name="region" />
      <Field label="Postal code" name="postalCode" />
      {message && <div role={error ? "alert" : "status"} className={`rounded-xl p-3 text-sm sm:col-span-2 ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>
        {message}{error && message.startsWith("Sign in") && <> <Link href="/account/sign-in" className="font-semibold underline">Sign in</Link></>}
      </div>}
      <button disabled={submitting} className="h-11 rounded-xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 sm:col-span-2">
        {submitting ? "Submitting…" : "Submit for verification"}
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required = false,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">{label}
      <input name={name} type={type} required={required} maxLength={120} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" />
    </label>
  );
}
