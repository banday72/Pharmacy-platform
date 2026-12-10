"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";

type Notification = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

async function fetchNotifications() {
  const response = await fetch("/api/notifications");
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Sign in to view notifications.");
  if (!response.ok) throw new Error(data.error ?? "Notifications could not be loaded.");
  return data as { notifications: Notification[]; unread: number };
}

export function NotificationList() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    let active = true;
    fetchNotifications()
      .then((data) => {
        if (!active) return;
        setItems(data.notifications);
        setUnread(data.unread);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Notifications could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function markAllRead() {
    setMarking(true);
    setError("");
    try {
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error("Notifications could not be updated.");
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now })));
      setUnread(0);
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : "Notifications could not be updated.");
    } finally {
      setMarking(false);
    }
  }

  if (loading) return <p className="mt-8 text-sm text-slate-500">Loading notifications…</p>;
  if (error.includes("Sign in")) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {error}{" "}
        <Link href="/account/sign-in" className="font-semibold text-emerald-800 underline">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{unread > 0 ? `${unread} unread` : "You're all caught up"}</p>
        <button
          onClick={() => void markAllRead()}
          disabled={marking || unread === 0}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 disabled:opacity-50"
        >
          <CheckCheck size={14} /> Mark all read
        </button>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <Bell className="mx-auto text-slate-400" size={26} />
          <p className="mt-3 font-semibold text-slate-900">No notifications yet</p>
          <p className="mt-2 text-sm text-slate-600">Reservation updates and pharmacy approvals will appear here.</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-2xl border bg-white p-4 ${item.readAt ? "border-slate-200" : "border-emerald-200"}`}
            >
              <div className="flex items-start gap-3">
                <span className={`mt-1 size-2 shrink-0 rounded-full ${item.readAt ? "bg-slate-300" : "bg-emerald-600"}`} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{item.body}</p>
                  <p className="mt-2 text-xs text-slate-400">{new Date(item.createdAt).toLocaleString()}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
