"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

type PharmacyStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

type Pharmacy = {
  id: string;
  name: string;
  licenseNumber: string;
  status: PharmacyStatus;
  phone: string;
  email: string | null;
  createdAt: string;
  branches: { id: string; name: string; city: string; isActive: boolean }[];
  _count: { memberships: number; reservations: number };
};

const statusStyles: Record<PharmacyStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-50 text-red-800",
  SUSPENDED: "bg-slate-200 text-slate-700",
};

const actionLabels: Record<PharmacyStatus, string> = {
  APPROVED: "Approve",
  REJECTED: "Reject",
  SUSPENDED: "Suspend",
  PENDING: "Pending",
};

const actionStyles: Record<PharmacyStatus, string> = {
  APPROVED: "bg-emerald-700 text-white hover:bg-emerald-800",
  REJECTED: "border border-red-200 bg-white text-red-700 hover:border-red-300",
  SUSPENDED: "border border-slate-200 bg-white text-slate-700 hover:border-slate-300",
  PENDING: "",
};

function actionsFor(status: PharmacyStatus): PharmacyStatus[] {
  switch (status) {
    case "PENDING":
      return ["APPROVED", "REJECTED"];
    case "APPROVED":
      return ["SUSPENDED"];
    case "REJECTED":
      return ["APPROVED"];
    default:
      return [];
  }
}

async function fetchPharmacies(): Promise<Pharmacy[]> {
  const response = await fetch("/api/admin/pharmacies");
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Sign in to review pharmacies.");
  if (response.status === 403)
    throw new Error(
      "Super administrator access is required. If you were just granted admin, sign out and sign in again.",
    );
  if (!response.ok) throw new Error(data.error ?? "Pharmacies could not be loaded.");
  return data.pharmacies as Pharmacy[];
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Pharmacies could not be loaded.";
}

export function AdminPharmacies() {
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPharmacies()
      .then((values) => {
        if (!active) return;
        setPharmacies(values);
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
      const values = await fetchPharmacies();
      setPharmacies(values);
      setError("");
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(id: string, status: PharmacyStatus) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/admin/pharmacies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Pharmacy status could not be updated.");
      setPharmacies((list) => list.map((pharmacy) => (pharmacy.id === id ? { ...pharmacy, status } : pharmacy)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Pharmacy status could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = pharmacies.filter((pharmacy) => pharmacy.status === "PENDING").length;

  return (
    <div className="mt-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{pharmacies.length}</span> total ·{" "}
          <span className="font-semibold text-amber-800">{pendingCount}</span> awaiting review
        </p>
        <button
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 disabled:opacity-60"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {loading && !pharmacies.length && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" /> Loading pharmacies…
        </div>
      )}

      {!loading && !error && !pharmacies.length && (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
          <Building2 className="mx-auto text-slate-400" size={24} />
          <p className="mt-3 font-semibold text-slate-900">No pharmacies yet</p>
          <p className="mt-1 text-sm text-slate-600">Applications will appear here for review.</p>
        </div>
      )}

      <div className="space-y-4">
        {pharmacies.map((pharmacy) => {
          const busy = busyId === pharmacy.id;
          const actions = actionsFor(pharmacy.status);
          return (
            <article key={pharmacy.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-950">{pharmacy.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${statusStyles[pharmacy.status]}`}
                    >
                      {pharmacy.status.toLowerCase()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Licence: {pharmacy.licenseNumber}</p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={13} /> {pharmacy.phone}
                    </span>
                    {pharmacy.email && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={13} /> {pharmacy.email}
                      </span>
                    )}
                    <span className="text-slate-500">
                      {pharmacy._count.memberships} member{pharmacy._count.memberships === 1 ? "" : "s"} ·{" "}
                      {pharmacy._count.reservations} reservation
                      {pharmacy._count.reservations === 1 ? "" : "s"}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1">
                    {pharmacy.branches.map((branch) => (
                      <li key={branch.id} className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                        <MapPin size={13} className="text-emerald-700" />
                        {branch.name}, {branch.city}
                        {!branch.isActive && <span className="text-slate-400">(inactive)</span>}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                  {pharmacy.status === "APPROVED" && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                      <ShieldCheck size={14} /> Live
                    </span>
                  )}
                  {pharmacy.status === "SUSPENDED" && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                      <ShieldAlert size={14} /> Locked
                    </span>
                  )}
                  {actions.map((status) => (
                    <button
                      key={status}
                      onClick={() => void updateStatus(pharmacy.id, status)}
                      disabled={busy}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${actionStyles[status]}`}
                    >
                      {busy && <Loader2 size={13} className="animate-spin" />}
                      {actionLabels[status]}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
