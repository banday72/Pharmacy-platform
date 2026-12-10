"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Reservation = {
  id: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  pharmacy: { name: string };
  branch: { name: string; city: string };
  items: Array<{
    quantity: number;
    unitPrice: string;
    medicine: { brandName: string; genericName: string; strength: string; dosageForm: string };
  }>;
};

export function ReservationHistory() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReservations()
      .then((values) => setReservations(values))
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Reservations could not be loaded.");
      })
      .finally(() => setLoading(false));
  }, []);

  async function loadReservations() {
    try {
      setReservations(await fetchReservations());
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Reservations could not be loaded.");
    }
  }

  async function cancelReservation(id: string) {
    const response = await fetch(`/api/reservations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Reservation could not be cancelled.");
      return;
    }
    await loadReservations();
  }

  if (loading) return <p className="mt-8 text-sm text-slate-500">Loading reservations…</p>;
  if (error.includes("Sign in")) {
    return <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">{error} <Link href="/account/sign-in" className="font-semibold text-emerald-800 underline">Sign in</Link></div>;
  }

  return (
    <div className="mt-8 space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!reservations.length && !error && (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
          <p className="font-semibold text-slate-900">No reservations yet</p>
          <Link href="/search" className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline">Find a medicine</Link>
        </div>
      )}
      {reservations.map((reservation) => (
        <article key={reservation.id} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="font-bold text-slate-950">{reservation.pharmacy.name}</p>
              <p className="mt-1 text-xs text-slate-500">{reservation.branch.name} · {reservation.branch.city}</p>
              <p className="mt-2 text-xs text-slate-500">Requested {new Date(reservation.createdAt).toLocaleString()}</p>
            </div>
            <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${reservation.status === "COLLECTED" ? "bg-emerald-700 text-white" : reservation.status === "ACCEPTED" ? "bg-emerald-100 text-emerald-800" : reservation.status === "PENDING" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
              {reservation.status.toLowerCase()}
            </span>
          </div>
          <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {reservation.items.map((item) => (
              <li key={`${reservation.id}-${item.medicine.brandName}`} className="flex justify-between gap-3 text-sm">
                <span className="text-slate-700">{item.medicine.brandName} · {item.medicine.strength} × {item.quantity}</span>
                <span className="font-medium text-slate-900">{new Intl.NumberFormat(undefined, { style: "currency", currency: "INR" }).format(Number(item.unitPrice) * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {reservation.status === "PENDING" && new Date(reservation.expiresAt) > new Date() && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">Hold expires {new Date(reservation.expiresAt).toLocaleTimeString()}</p>
              <button onClick={() => void cancelReservation(reservation.id)} className="text-xs font-semibold text-slate-600 underline hover:text-red-700">Cancel request</button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

async function fetchReservations() {
  const response = await fetch("/api/reservations");
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Reservations could not be loaded.");
  return data.reservations as Reservation[];
}
