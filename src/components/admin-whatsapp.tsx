"use client";

import { useEffect, useState } from "react";
import { Image as ImageIcon, Loader2, MessageCircle } from "lucide-react";

type Message = {
  id: string;
  direction: string;
  messageType: string;
  body: string | null;
  mediaId: string | null;
  status: string;
  createdAt: string;
};

type Conversation = {
  id: string;
  waId: string;
  state: string;
  lastMessageAt: string | null;
  customer: { name: string | null; email: string | null } | null;
  messages: Message[];
};

const stateStyles: Record<string, string> = {
  HANDOFF_REQUIRED: "bg-amber-50 text-amber-800",
  OPEN: "bg-emerald-100 text-emerald-800",
};

async function fetchConversations(state: string) {
  const response = await fetch(`/api/admin/whatsapp?state=${encodeURIComponent(state)}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Conversations could not be loaded.");
  return data.conversations as Conversation[];
}

export function AdminWhatsApp() {
  const [filter, setFilter] = useState<"HANDOFF_REQUIRED" | "all">("HANDOFF_REQUIRED");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchConversations(filter)
      .then((list) => {
        if (!active) return;
        setConversations(list);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Conversations could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
          {(["HANDOFF_REQUIRED", "all"] as const).map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === value ? "bg-emerald-700 text-white" : "text-slate-600 hover:text-emerald-800"
              }`}
            >
              {value === "all" ? "All conversations" : "Needs a pharmacist"}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          Read-only inbox. Sending replies needs WhatsApp Cloud API credentials.
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-slate-500">
          <Loader2 size={15} className="animate-spin" /> Loading conversations…
        </p>
      ) : conversations.length === 0 && !error ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <MessageCircle className="mx-auto text-slate-400" size={26} />
          <p className="mt-3 font-semibold text-slate-900">No conversations here</p>
          <p className="mt-2 text-sm text-slate-600">
            Image messages and unmatched medicine names are routed here for a pharmacist.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {conversations.map((conversation) => (
            <article key={conversation.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-bold text-slate-950">
                    {conversation.customer?.name ?? `+${conversation.waId}`}
                  </p>
                  <p className="text-xs text-slate-500">
                    {conversation.customer?.email ?? "Not linked to an account"}
                    {conversation.lastMessageAt ? ` · ${new Date(conversation.lastMessageAt).toLocaleString()}` : ""}
                  </p>
                </div>
                <span
                  className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                    stateStyles[conversation.state] ?? "bg-slate-100 text-slate-600"
                  }`}
                >
                  {conversation.state.replaceAll("_", " ").toLowerCase()}
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {[...conversation.messages].reverse().map((message) => {
                  const outgoing = message.direction === "OUTGOING";
                  return (
                    <li key={message.id} className={`flex ${outgoing ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                          outgoing ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-slate-800"
                        }`}
                      >
                        {message.messageType === "image" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            <ImageIcon size={14} /> Photo sent
                            {message.mediaId ? <span className="text-slate-400">({message.mediaId.slice(0, 12)}…)</span> : null}
                          </span>
                        ) : (
                          <p className="whitespace-pre-wrap">{message.body ?? message.messageType}</p>
                        )}
                        <p className="mt-1 text-[10px] text-slate-400">
                          {new Date(message.createdAt).toLocaleTimeString()} · {message.status.toLowerCase()}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
