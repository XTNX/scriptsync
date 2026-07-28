import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { assertCan } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { webhookEndpoints } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { WebhookCreateForm } from "./webhook-create-form";

export default async function WebhooksPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login");

  try {
    assertCan(session.role, "webhook:manage");
  } catch {
    redirect("/dashboard");
  }

  const endpoints = await db
    .select()
    .from(webhookEndpoints)
    .where(eq(webhookEndpoints.companyId, session.companyId));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Webhooks</h1>
          <p className="text-gray-600">
            HMAC-signed webhook endpoints for event notifications
          </p>
        </div>
      </div>

      <WebhookCreateForm />

      {endpoints.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">No webhook endpoints configured yet.</p>
            <p className="mt-2 text-sm text-gray-400">
              Webhooks deliver HMAC-SHA256 signed payloads for events like
              project.created, translation.approved, audio.recorded.
            </p>
            <div className="mx-auto mt-6 max-w-md rounded-md bg-gray-50 p-4 text-left">
              <p className="text-xs font-semibold text-gray-600">
                Example payload:
              </p>
              <pre className="mt-2 overflow-x-auto text-xs text-gray-700">
                {JSON.stringify(
                  {
                    event: "translation.approved",
                    data: {
                      segmentId: "uuid",
                      projectId: "uuid",
                      language: "ru",
                    },
                    timestamp: "2026-07-28T12:00:00Z",
                  },
                  null,
                  2,
                )}
              </pre>
              <p className="mt-3 text-xs text-gray-500">
                Headers: X-ScriptSync-Signature: sha256=...,
                X-ScriptSync-Event: translation.approved
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-4 py-3 font-medium">URL</th>
                <th className="px-4 py-3 font-medium">Events</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Secret</th>
                <th className="px-4 py-3 font-medium">Last Delivery</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((ep) => (
                <tr key={ep.id} className="border-b">
                  <td className="px-4 py-3 font-mono text-xs">{ep.url}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(ep.events as string[]).map((event) => (
                        <Badge key={event} variant="outline">
                          {event}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {ep.isActive ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="destructive">Disabled</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">
                    {ep.secret.slice(0, 8)}...
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {ep.lastDeliveredAt
                      ?.toISOString()
                      .slice(0, 16)
                      .replace("T", " ") ?? "Never"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
