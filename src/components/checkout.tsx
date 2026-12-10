"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Loader2, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { cartItemKey, cartTotal, groupByBranch } from "@/lib/cart";
import { useCart } from "./cart-provider";

type CreatedReservation = {
  id: string;
  status: string;
  pharmacy?: { name: string };
  branch?: { name: string; city: string };
};

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

export function Checkout() {
  const { items, setQuantity, remove, clear } = useCart();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<CreatedReservation[] | null>(null);

  const groups = groupByBranch(items);
  const total = cartTotal(items);
  const currency = groups[0]?.currency ?? "INR";

  if (created) {
    return (
      <div className="mt-8 rounded-2xl border border-emerald-200 bg-white p-7 text-center">
        <CheckCircle2 className="mx-auto text-emerald-700" size={38} />
        <h2 className="mt-3 text-lg font-bold text-slate-950">Reservation request sent</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          {created.length} request{created.length === 1 ? "" : "s"} created. The pharmacy must confirm each hold before it is guaranteed.
        </p>
        <ul className="mx-auto mt-4 max-w-md space-y-1 text-left text-sm text-slate-700">
          {created.map((reservation) => (
            <li key={reservation.id} className="flex justify-between gap-3 border-t border-slate-100 pt-2">
              <span>{reservation.pharmacy?.name ?? "Pharmacy"} · {reservation.branch?.name ?? "Branch"}</span>
              <span className="font-semibold text-amber-700">{reservation.status.toLowerCase()}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/account/reservations" className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">View my reservations</Link>
          <Link href="/search" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-emerald-300">Keep searching</Link>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
        <ShoppingBag className="mx-auto text-slate-400" size={30} />
        <p className="mt-3 font-semibold text-slate-900">Your cart is empty</p>
        <p className="mt-2 text-sm text-slate-600">Add medicines from a pharmacy listing to request a hold.</p>
        <Link href="/search" className="mt-5 inline-block rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">Find a medicine</Link>
      </div>
    );
  }

  async function placeReservations() {
    setSubmitting(true);
    setError("");
    const existing = created ?? [];
    try {
      for (const group of groups) {
        const response = await fetch("/api/reservations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            branchId: group.branchId,
            items: group.items.map((item) => ({ medicineId: item.medicineId, quantity: item.quantity })),
            notes: notes[group.branchId]?.trim() || undefined,
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          setError("Sign in to place your reservation requests.");
          setCreated(existing.length ? existing : null);
          return;
        }
        if (!response.ok) {
          throw new Error(data.error ?? "A reservation could not be requested.");
        }
        existing.push(data.reservation as CreatedReservation);
      }
      clear();
      setCreated(existing);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Reservations could not be requested.");
      setCreated(existing.length ? existing : null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-8 space-y-4">
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error} {error.startsWith("Sign in") && <Link href="/account/sign-in" className="font-semibold underline">Sign in</Link>}
        </p>
      )}

      {groups.map((group) => (
        <article key={group.branchId} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-bold text-slate-950">{group.pharmacyName}</p>
              <p className="mt-1 text-xs text-slate-500">{group.branchName} · {group.city}</p>
            </div>
            <p className="text-xs font-medium text-emerald-800">One reservation request per branch</p>
          </div>
          <ul className="mt-4 space-y-3">
            {group.items.map((item) => {
              const key = cartItemKey(item);
              return (
                <li key={key} className="flex flex-col gap-3 border-b border-slate-50 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{item.brandName} <span className="font-normal text-slate-600">{item.strength} · {item.dosageForm}</span></p>
                    <p className="mt-0.5 text-xs text-slate-500">{item.genericName}{item.prescriptionClass !== "OTC" ? ` · ${item.prescriptionClass.replaceAll("_", " ").toLowerCase()}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setQuantity(key, item.quantity - 1)}
                        className="grid size-8 place-items-center text-slate-600 hover:text-emerald-800"
                        aria-label={`Reduce ${item.brandName} quantity`}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-8 text-center text-sm font-semibold text-slate-900">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity(key, item.quantity + 1)}
                        className="grid size-8 place-items-center text-slate-600 hover:text-emerald-800"
                        aria-label={`Increase ${item.brandName} quantity`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <span className="w-20 text-right text-sm font-semibold text-slate-900">{formatMoney(Number(item.price) * item.quantity, item.currency)}</span>
                    <button
                      type="button"
                      onClick={() => remove(key)}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
                      aria-label={`Remove ${item.brandName}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <label className="mt-4 block text-xs font-semibold text-slate-700">
            Note for this pharmacy (optional)
            <textarea
              value={notes[group.branchId] ?? ""}
              onChange={(event) => setNotes((current) => ({ ...current, [group.branchId]: event.target.value }))}
              rows={2}
              maxLength={500}
              placeholder="Prescription reference, preferred pickup time, or question for the pharmacist."
              className="mt-2 w-full rounded-xl border border-slate-200 bg-[#f7faf9] px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-emerald-300 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
        </article>
      ))}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-600">Estimated total ({items.reduce((sum, item) => sum + item.quantity, 0)} items)</span>
          <span className="text-lg font-bold text-slate-950">{formatMoney(total, currency)}</span>
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-700" />
          Holds usually expire within 15 minutes unless the pharmacy confirms. Prescription medicines are dispensed only against a valid prescription.
        </p>
        <button
          type="button"
          onClick={() => void placeReservations()}
          disabled={submitting}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <ShoppingBag size={16} />}
          {submitting ? "Requesting…" : "Request reservations"}
        </button>
      </div>
    </div>
  );
}
