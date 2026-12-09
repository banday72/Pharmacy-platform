"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, MapPin, MessageCircle, Pill, ShieldAlert } from "lucide-react";

type PharmacyListing = {
  id: string;
  quantityAvailable: number;
  price: string;
  currency: string;
  availability: "VERIFIED" | "STALE";
  lastVerifiedAt: string | null;
  branch: {
    id: string;
    name: string;
    address: string;
    city: string;
    phone: string;
    pharmacy: { id: string; name: string };
  };
};

type MedicineResult = {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string | null;
  prescriptionClass: string;
  pharmacies: PharmacyListing[];
};

export function SearchResults({ query }: { query: string }) {
  const [results, setResults] = useState<MedicineResult[]>([]);
  const [loading, setLoading] = useState(query.trim().length >= 2);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (query.trim().length < 2) return;

    const controller = new AbortController();
    fetch(`/api/medicines/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Search could not be completed.");
        setResults(data.results as MedicineResult[]);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") {
          setMessage(error.message);
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [query]);

  if (query.trim().length < 2) {
    return <p className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-600">Enter at least two characters to search verified medicines.</p>;
  }

  return (
    <div className="mt-9">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Results for “{query}”</h2>
          <p className="mt-1 text-xs text-slate-500">Strength and dosage form are shown separately to help distinguish similar products.</p>
        </div>
        {loading && <span className="text-xs font-medium text-emerald-800">Searching…</span>}
      </div>
      {message && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{message}</p>}
      {!loading && !message && results.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
          <Pill className="mx-auto text-slate-400" size={25} />
          <p className="mt-3 font-semibold text-slate-900">No verified catalogue matches yet</p>
          <p className="mt-2 text-sm text-slate-600">Try a brand name or active ingredient. Do not substitute medicines without advice from a pharmacist or prescriber.</p>
        </div>
      )}
      <div className="space-y-4">
        {results.map((medicine) => (
          <article key={medicine.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Pill size={17} /></span>
                  <h3 className="text-lg font-bold text-slate-950">{medicine.brandName}</h3>
                  <BadgeCheck size={17} className="text-emerald-700" aria-label="Verified catalogue entry" />
                </div>
                <p className="mt-3 text-sm text-slate-700">{medicine.genericName} <span className="font-semibold">{medicine.strength}</span> · {medicine.dosageForm}</p>
                {medicine.manufacturer && <p className="mt-1 text-xs text-slate-500">Manufacturer: {medicine.manufacturer}</p>}
                <span className="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">{medicine.prescriptionClass.replaceAll("_", " ").toLowerCase()}</span>
              </div>
              <p className="text-xs text-slate-500">{medicine.pharmacies.length} pharmacy listing{medicine.pharmacies.length === 1 ? "" : "s"}</p>
            </div>
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              {medicine.pharmacies.length === 0 && <p className="text-sm text-slate-500">No branches have listed this medicine yet.</p>}
              {medicine.pharmacies.map((listing) => {
                const verified = listing.availability === "VERIFIED";
                const phone = listing.branch.phone.replace(/\D/g, "");
                return (
                  <div key={listing.id} className="flex flex-col gap-3 rounded-xl bg-[#f7faf9] p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900">{listing.branch.pharmacy.name}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600"><MapPin size={13} className="mt-0.5 shrink-0" />{listing.branch.name} · {listing.branch.city}</p>
                      <p className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${verified ? "text-emerald-800" : "text-amber-800"}`}>
                        {verified ? <BadgeCheck size={14} /> : <ShieldAlert size={14} />}
                        {verified ? `Verified ${new Date(listing.lastVerifiedAt!).toLocaleString()}` : "Stock not recently verified — call to confirm"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="text-base font-bold text-slate-900">{new Intl.NumberFormat(undefined, { style: "currency", currency: listing.currency }).format(Number(listing.price))}</span>
                      {verified && <button onClick={() => void requestReservation(medicine.id, listing.branch.id, setMessage)} className="rounded-lg bg-emerald-700 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800">Request hold</button>}
                      {phone && <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" aria-label={`Contact ${listing.branch.pharmacy.name} on WhatsApp`} className="grid size-10 place-items-center rounded-lg border border-slate-200 bg-white text-emerald-800 hover:border-emerald-300"><MessageCircle size={17} /></a>}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
      {message.startsWith("Sign in") && <Link href="/account/sign-in" className="mt-4 inline-block text-sm font-semibold text-emerald-800 underline">Sign in</Link>}
      {message && results.length > 0 && <p aria-live="polite" className="mt-3 text-sm text-slate-700">{message}</p>}
    </div>
  );
}

async function requestReservation(medicineId: string, branchId: string, setMessage: (message: string) => void) {
  setMessage("");
  try {
    const response = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branchId, items: [{ medicineId, quantity: 1 }] }),
    });
    const data = await response.json();
    if (response.status === 401) {
      setMessage("Sign in to request this reservation.");
      return;
    }
    if (!response.ok) throw new Error(data.error ?? "Reservation could not be requested.");
    setMessage("Request sent. The pharmacy must confirm your reservation.");
  } catch (error) {
    setMessage(error instanceof Error ? error.message : "Reservation could not be requested.");
  }
}
