"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Pill, Plus, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";

type PrescriptionClass = "OTC" | "PHARMACY_ONLY" | "PRESCRIPTION_ONLY";

type Medicine = {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string | null;
  packaging: string | null;
  prescriptionClass: PrescriptionClass;
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
  _count: { inventory: number };
};

const classLabels: Record<PrescriptionClass, string> = {
  OTC: "OTC",
  PHARMACY_ONLY: "Pharmacy only",
  PRESCRIPTION_ONLY: "Prescription only",
};

const classStyles: Record<PrescriptionClass, string> = {
  OTC: "bg-emerald-50 text-emerald-800",
  PHARMACY_ONLY: "bg-amber-50 text-amber-800",
  PRESCRIPTION_ONLY: "bg-red-50 text-red-800",
};

async function fetchMedicines(): Promise<Medicine[]> {
  const response = await fetch("/api/admin/medicines");
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Sign in to manage the catalogue.");
  if (response.status === 403)
    throw new Error(
      "Super administrator access is required. If you were just granted admin, sign out and sign in again.",
    );
  if (!response.ok) throw new Error(data.error ?? "Medicines could not be loaded.");
  return data.medicines as Medicine[];
}

function errorMessage(error: unknown, fallback = "Medicines could not be loaded.") {
  return error instanceof Error ? error.message : fallback;
}

export function AdminMedicines() {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    fetchMedicines()
      .then((values) => {
        if (!active) return;
        setMedicines(values);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    setLoading(true);
    try {
      setMedicines(await fetchMedicines());
      setError("");
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }

  async function createMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/medicines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: String(data.get("brandName") ?? ""),
          genericName: String(data.get("genericName") ?? ""),
          strength: String(data.get("strength") ?? ""),
          dosageForm: String(data.get("dosageForm") ?? ""),
          manufacturer: String(data.get("manufacturer") ?? "") || undefined,
          prescriptionClass: String(data.get("prescriptionClass") ?? "PHARMACY_ONLY"),
          isVerified: data.get("isVerified") === "on",
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Medicine could not be added.");
      const medicine = result.medicine as Medicine;
      setMedicines((list) => [medicine, ...list]);
      setNotice(`Added ${medicine.brandName} · ${medicine.strength}.`);
      form.reset();
    } catch (createError) {
      setError(errorMessage(createError, "Medicine could not be added."));
    } finally {
      setSubmitting(false);
    }
  }

  async function patchMedicine(id: string, change: Partial<Pick<Medicine, "isVerified" | "isActive">>) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/admin/medicines/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Medicine could not be updated.");
      const medicine = result.medicine as Medicine;
      setMedicines((list) => list.map((item) => (item.id === id ? medicine : item)));
    } catch (updateError) {
      setError(errorMessage(updateError, "Medicine could not be updated."));
    } finally {
      setBusyId(null);
    }
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? medicines.filter((medicine) =>
        [medicine.brandName, medicine.genericName, medicine.strength, medicine.dosageForm]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : medicines;
  const verifiedCount = medicines.filter((medicine) => medicine.isVerified).length;

  return (
    <div className="mt-8 space-y-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{medicines.length}</span> total ·{" "}
          <span className="font-semibold text-emerald-800">{verifiedCount}</span> verified
        </p>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter by name…"
            className="h-10 w-44 rounded-full border border-slate-200 px-3.5 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
          />
          <button
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 disabled:opacity-60"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      <form onSubmit={createMedicine} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
          <Plus size={16} className="text-emerald-700" /> Add a catalogue medicine
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Input label="Brand name" name="brandName" required />
          <Input label="Generic name" name="genericName" required />
          <Input label="Strength" name="strength" required placeholder="500 mg" />
          <Input label="Dosage form" name="dosageForm" required placeholder="Tablet" />
          <Input label="Manufacturer (optional)" name="manufacturer" />
          <label className="block text-sm font-medium text-slate-700">
            Prescription class
            <select
              name="prescriptionClass"
              defaultValue="PHARMACY_ONLY"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="OTC">OTC</option>
              <option value="PHARMACY_ONLY">Pharmacy only</option>
              <option value="PRESCRIPTION_ONLY">Prescription only</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" name="isVerified" defaultChecked className="size-4 rounded border-slate-300 text-emerald-700" />
            Verified (visible in customer search)
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />} Add medicine
          </button>
        </div>
      </form>

      {loading && !medicines.length && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" /> Loading catalogue…
        </div>
      )}

      {!loading && !error && !medicines.length && (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
          <Pill className="mx-auto text-slate-400" size={24} />
          <p className="mt-3 font-semibold text-slate-900">The catalogue is empty</p>
          <p className="mt-1 text-sm text-slate-600">Add medicines above, or run the seed script.</p>
        </div>
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Medicine</th>
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Stocked</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((medicine) => {
                const busy = busyId === medicine.id;
                return (
                  <tr key={medicine.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {medicine.brandName} · {medicine.strength}
                      </p>
                      <p className="text-xs text-slate-500">
                        {medicine.genericName} · {medicine.dosageForm}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${classStyles[medicine.prescriptionClass]}`}>
                        {classLabels[medicine.prescriptionClass]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{medicine._count.inventory} branch(es)</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            medicine.isVerified ? "bg-emerald-100 text-emerald-800" : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {medicine.isVerified ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                          {medicine.isVerified ? "verified" : "unverified"}
                        </span>
                        {!medicine.isActive && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                            inactive
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          onClick={() => void patchMedicine(medicine.id, { isVerified: !medicine.isVerified })}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-300 disabled:opacity-60"
                        >
                          {busy ? <Loader2 size={12} className="animate-spin" /> : medicine.isVerified ? <ShieldAlert size={12} /> : <CheckCircle2 size={12} />}
                          {medicine.isVerified ? "Unverify" : "Verify"}
                        </button>
                        <button
                          onClick={() => void patchMedicine(medicine.id, { isActive: !medicine.isActive })}
                          disabled={busy}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
                            medicine.isActive
                              ? "border-red-200 bg-white text-red-700 hover:border-red-300"
                              : "border-emerald-200 bg-white text-emerald-700 hover:border-emerald-300"
                          }`}
                        >
                          {medicine.isActive ? "Deactivate" : "Reactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Input({
  label,
  name,
  required = false,
  placeholder,
}: {
  label: string;
  name: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        name={name}
        required={required}
        placeholder={placeholder}
        maxLength={120}
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
      />
    </label>
  );
}
