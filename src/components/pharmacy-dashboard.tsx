"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Loader2,
  MapPin,
  PackagePlus,
  Pill,
  RefreshCw,
  Search,
} from "lucide-react";

type Branch = {
  id: string;
  name: string;
  city: string;
  address: string;
  role: string;
  pharmacy: { id: string; name: string };
};

type PendingPharmacy = { id: string; name: string; status: string };

type BranchResponse = { branches: Branch[]; pending: PendingPharmacy[] };

type Medicine = {
  id: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string | null;
  prescriptionClass: string;
};

type InventoryRow = {
  id: string;
  quantityOnHand: number;
  quantityReserved: number;
  quantityAvailable: number;
  price: string;
  currency: string;
  lastVerifiedAt: string | null;
  medicine: Medicine;
};

type ReservationItem = {
  quantity: number;
  unitPrice: string;
  medicine: {
    brandName: string;
    genericName: string;
    strength: string;
    dosageForm: string;
    prescriptionClass: string;
  };
};

type Reservation = {
  id: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  customer: { name: string | null };
  branch: { name: string; city: string };
  items: ReservationItem[];
};

const statusStyles: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-800",
  ACCEPTED: "bg-emerald-100 text-emerald-800",
  COLLECTED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-50 text-red-800",
  EXPIRED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-slate-100 text-slate-600",
};

function errorMessage(error: unknown, fallback = "Something went wrong.") {
  return error instanceof Error ? error.message : fallback;
}

async function jsonOrThrow<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Sign in to continue.");
  if (response.status === 403) throw new Error("You do not have access to this pharmacy.");
  if (!response.ok) throw new Error((data as { error?: string }).error ?? fallback);
  return data as T;
}

async function fetchBranches(): Promise<BranchResponse> {
  const response = await fetch("/api/pharmacy/branches");
  const data = await jsonOrThrow<{ branches: Branch[]; pending?: PendingPharmacy[] }>(
    response,
    "Branches could not be loaded.",
  );
  return { branches: data.branches, pending: data.pending ?? [] };
}

async function fetchReservations() {
  const response = await fetch("/api/pharmacy/reservations");
  return (await jsonOrThrow<{ reservations: Reservation[] }>(response, "Reservations could not be loaded."))
    .reservations;
}

async function fetchInventory(branchId: string) {
  const response = await fetch(`/api/pharmacy/inventory?branchId=${encodeURIComponent(branchId)}`);
  return (await jsonOrThrow<{ inventory: InventoryRow[] }>(response, "Inventory could not be loaded.")).inventory;
}

async function fetchCatalog(term: string) {
  const response = await fetch(`/api/pharmacy/medicines?q=${encodeURIComponent(term)}`);
  return (await jsonOrThrow<{ medicines: Medicine[] }>(response, "Catalog search failed.")).medicines;
}

function needsPrescription(reservation: Reservation) {
  return reservation.items.some((item) => item.medicine.prescriptionClass === "PRESCRIPTION_ONLY");
}

function pendingLabel(status: string) {
  if (status === "PENDING") return "waiting for admin approval";
  if (status === "REJECTED") return "not approved — contact support";
  if (status === "SUSPENDED") return "suspended — contact support";
  return status.toLowerCase();
}

export function PharmacyDashboard() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [pending, setPending] = useState<PendingPharmacy[]>([]);
  const [branchId, setBranchId] = useState("");
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [medicineQuery, setMedicineQuery] = useState("");
  const [medicineResults, setMedicineResults] = useState<Medicine[]>([]);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);

  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [verified, setVerified] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    Promise.all([fetchBranches(), fetchReservations()])
      .then(([branchData, reservationList]) => {
        if (!active) return;
        setBranches(branchData.branches);
        setPending(branchData.pending);
        setReservations(reservationList);
        if (branchData.branches.length) setBranchId(branchData.branches[0].id);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError, "Dashboard could not be loaded."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!branchId) return;
    let active = true;
    fetchInventory(branchId)
      .then((rows) => {
        if (active) setInventory(rows);
      })
      .catch((loadError: unknown) => {
        if (active) setError(errorMessage(loadError, "Inventory could not be loaded."));
      });
    return () => {
      active = false;
    };
  }, [branchId]);

  async function searchCatalog() {
    const term = medicineQuery.trim();
    if (term.length < 2) {
      setMedicineResults([]);
      return;
    }
    setSearching(true);
    setError("");
    try {
      setMedicineResults(await fetchCatalog(term));
    } catch (searchError) {
      setError(errorMessage(searchError, "Catalog search failed."));
    } finally {
      setSearching(false);
    }
  }

  async function saveStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId || !selectedMedicine) {
      setError("Search and select a medicine first.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/pharmacy/inventory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          medicineId: selectedMedicine.id,
          quantityOnHand: Number.parseInt(quantity, 10) || 0,
          price: Number.parseFloat(price) || 0,
        }),
      });
      await jsonOrThrow(response, "Stock could not be saved.");
      setNotice(`Saved ${selectedMedicine.brandName} · ${selectedMedicine.strength}.`);
      setSelectedMedicine(null);
      setMedicineResults([]);
      setMedicineQuery("");
      setQuantity("");
      setPrice("");
      setInventory(await fetchInventory(branchId));
    } catch (saveError) {
      setError(errorMessage(saveError, "Stock could not be saved."));
    } finally {
      setSaving(false);
    }
  }

  async function decide(reservation: Reservation, decision: "ACCEPTED" | "REJECTED") {
    setDecidingId(reservation.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/pharmacy/reservations/${reservation.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, prescriptionVerified: verified[reservation.id] === true }),
      });
      await jsonOrThrow(response, "Reservation could not be updated.");
      setNotice(
        decision === "ACCEPTED"
          ? "Reservation accepted — stock fulfilled."
          : "Reservation rejected — stock released.",
      );
      setReservations(await fetchReservations());
    } catch (decisionError) {
      setError(errorMessage(decisionError, "Reservation could not be updated."));
    } finally {
      setDecidingId(null);
    }
  }

  async function refreshReservations() {
    setError("");
    try {
      setReservations(await fetchReservations());
    } catch (loadError) {
      setError(errorMessage(loadError, "Reservations could not be loaded."));
    }
  }

  if (loading && !branches.length) {
    return (
      <div className="mt-8 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        <Loader2 size={16} className="animate-spin" /> Loading your pharmacy…
      </div>
    );
  }

  if (!branches.length) {
    return (
      <div className="mt-8 space-y-4">
        {pending.length > 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8">
            <p className="font-semibold text-amber-900">Application under review</p>
            <ul className="mt-2 space-y-1 text-sm text-amber-800">
              {pending.map((application) => (
                <li key={application.id}>
                  <span className="font-medium">{application.name}</span> — {pendingLabel(application.status)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-amber-800">
              You can manage stock and reservations once an administrator approves your pharmacy. Sign in again after
              approval.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
            <Building2 className="mx-auto text-slate-400" size={24} />
            <p className="mt-3 font-semibold text-slate-900">You don&apos;t manage a pharmacy yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Apply from the{" "}
              <a href="/pharmacy" className="font-semibold text-emerald-800 underline">
                pharmacy page
              </a>{" "}
              and wait for admin approval.
            </p>
          </div>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  const selectedBranch = branches.find((branch) => branch.id === branchId);

  return (
    <div className="mt-8 space-y-8">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Managing branch</p>
          <select
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 sm:w-auto"
          >
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.pharmacy.name} — {branch.name} ({branch.city})
              </option>
            ))}
          </select>
        </div>
        {selectedBranch && (
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <MapPin size={13} className="text-emerald-700" /> {selectedBranch.address}
          </p>
        )}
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-950">
          <PackagePlus size={18} className="text-emerald-700" /> Add or update stock
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Search the verified catalogue, then set the counted quantity and price. Saving marks the stock as freshly
          verified.
        </p>

        <form onSubmit={saveStock} className="mt-4 grid gap-3 sm:grid-cols-[1.6fr_.6fr_.8fr_auto] sm:items-end">
          <label className="block text-sm font-medium text-slate-700">
            Medicine
            <div className="mt-1.5 flex gap-2">
              <input
                value={medicineQuery}
                onChange={(event) => {
                  setMedicineQuery(event.target.value);
                  setSelectedMedicine(null);
                }}
                placeholder="Brand or generic name"
                className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() => void searchCatalog()}
                disabled={searching}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:border-emerald-300 disabled:opacity-60"
              >
                {searching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />} Find
              </button>
            </div>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Quantity
            <input
              type="number"
              min={0}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Price (₹)
            <input
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <button
            type="submit"
            disabled={saving || !selectedMedicine}
            className="h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save stock"}
          </button>
        </form>

        {medicineResults.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {medicineResults.map((medicine) => (
              <li key={medicine.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMedicine(medicine);
                    setMedicineResults([]);
                    setMedicineQuery(`${medicine.brandName} · ${medicine.strength}`);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-emerald-50 ${
                    selectedMedicine?.id === medicine.id ? "bg-emerald-50" : ""
                  }`}
                >
                  <span className="inline-flex items-center gap-2 text-slate-800">
                    <Pill size={14} className="text-emerald-700" />
                    {medicine.brandName} · {medicine.strength} · {medicine.dosageForm}
                  </span>
                  <span className="truncate text-xs text-slate-500">{medicine.genericName}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {selectedMedicine && (
          <p className="mt-3 text-xs font-medium text-emerald-800">
            Selected: {selectedMedicine.brandName} · {selectedMedicine.strength} · {selectedMedicine.dosageForm}
          </p>
        )}

        <h3 className="mt-6 text-sm font-semibold text-slate-900">Current stock</h3>
        {inventory.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No stock recorded for this branch yet.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Medicine</th>
                  <th className="py-2 pr-3 font-semibold">On hand</th>
                  <th className="py-2 pr-3 font-semibold">Reserved</th>
                  <th className="py-2 pr-3 font-semibold">Available</th>
                  <th className="py-2 pr-3 font-semibold">Price</th>
                  <th className="py-2 font-semibold">Checked</th>
                </tr>
              </thead>
              <tbody>
                {inventory.map((row) => (
                  <tr key={row.id} className="border-b border-slate-50 last:border-0">
                    <td className="py-2.5 pr-3 text-slate-800">
                      <span className="font-medium">{row.medicine.brandName}</span>
                      <span className="text-slate-500"> · {row.medicine.strength}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.quantityOnHand}</td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.quantityReserved}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.quantityAvailable}</td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {new Intl.NumberFormat(undefined, { style: "currency", currency: row.currency }).format(
                        Number(row.price),
                      )}
                    </td>
                    <td className="py-2.5 text-xs text-slate-500">
                      {row.lastVerifiedAt ? new Date(row.lastVerifiedAt).toLocaleString() : "never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-950">Reservations</h2>
          <button
            onClick={() => void refreshReservations()}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-300"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {reservations.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No reservation requests yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {reservations.map((reservation) => {
              const pending = reservation.status === "PENDING" && new Date(reservation.expiresAt) > new Date();
              const requiresRx = needsPrescription(reservation);
              const busy = decidingId === reservation.id;
              return (
                <article key={reservation.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {reservation.customer.name ?? "Customer"} · {reservation.branch.name},{" "}
                        {reservation.branch.city}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Requested {new Date(reservation.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                        statusStyles[reservation.status] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {reservation.status.toLowerCase()}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3">
                    {reservation.items.map((item) => (
                      <li
                        key={`${reservation.id}-${item.medicine.brandName}-${item.medicine.strength}`}
                        className="flex justify-between gap-3 text-sm text-slate-700"
                      >
                        <span>
                          {item.medicine.brandName} · {item.medicine.strength} × {item.quantity}
                        </span>
                        <span className="text-slate-900">
                          {new Intl.NumberFormat(undefined, { style: "currency", currency: "INR" }).format(
                            Number(item.unitPrice) * item.quantity,
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {pending && (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      {requiresRx && (
                        <label className="mb-3 flex items-center gap-2 text-xs font-medium text-slate-700">
                          <input
                            type="checkbox"
                            checked={verified[reservation.id] === true}
                            onChange={(event) =>
                              setVerified((current) => ({ ...current, [reservation.id]: event.target.checked }))
                            }
                            className="size-4 rounded border-slate-300 text-emerald-700"
                          />
                          Prescription verified (required for prescription-only items)
                        </label>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => void decide(reservation, "ACCEPTED")}
                          disabled={busy || (requiresRx && verified[reservation.id] !== true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          {busy && <Loader2 size={13} className="animate-spin" />} Accept
                        </button>
                        <button
                          onClick={() => void decide(reservation, "REJECTED")}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:border-red-300 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
