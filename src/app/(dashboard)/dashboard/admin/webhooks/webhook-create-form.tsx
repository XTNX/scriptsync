"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

const AVAILABLE_EVENTS = [
  "project.created",
  "project.updated",
  "translation.submitted",
  "translation.approved",
  "translation.rejected",
  "audio.recorded",
  "segment.created",
  "webhook.test",
] as const;

export function WebhookCreateForm() {
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const toggleEvent = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!url.trim()) {
      setError("URL is required");
      return;
    }
    if (selectedEvents.length === 0) {
      setError("Select at least one event");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, events: selectedEvents }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error?.message ?? "Failed to create webhook");
        return;
      }

      setUrl("");
      setSelectedEvents([]);
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setCreating(false);
    }
  };

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        + Create Webhook Endpoint
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border bg-white p-4 space-y-4"
    >
      <h3 className="font-semibold">New Webhook Endpoint</h3>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Endpoint URL
        </label>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/webhooks/scriptsync"
          className="w-full rounded-md border px-3 py-2 text-sm"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Events to subscribe
        </label>
        <div className="flex flex-wrap gap-2">
          {AVAILABLE_EVENTS.map((event) => (
            <button
              key={event}
              type="button"
              onClick={() => toggleEvent(event)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                selectedEvents.includes(event)
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-gray-300 text-gray-600 hover:border-gray-400"
              }`}
            >
              {event}
            </button>
          ))}
        </div>
        {selectedEvents.length > 0 && (
          <p className="mt-1 text-xs text-gray-500">
            {selectedEvents.length} event(s) selected
          </p>
        )}
      </div>

      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={creating}>
          {creating ? "Creating..." : "Create Endpoint"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
        >
          Cancel
        </Button>
      </div>

      <p className="text-xs text-gray-400">
        A secret will be auto-generated. All payloads are signed with HMAC-SHA256.
      </p>
    </form>
  );
}
