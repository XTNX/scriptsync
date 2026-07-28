import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { assertCan } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { formatTimecode } from "@/lib/utils";

export default async function AuditLogPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login");

  try {
    assertCan(session.role, "audit:read");
  } catch {
    redirect("/dashboard");
  }

  const logs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      resourceType: auditLogs.resourceType,
      resourceId: auditLogs.resourceId,
      ipAddress: auditLogs.ipAddress,
      createdAt: auditLogs.createdAt,
      userName: users.name,
      userEmail: users.email,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(eq(auditLogs.companyId, session.companyId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audit Log</h1>
        <p className="text-gray-600">
          Content access and security events for TPN compliance
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="px-4 py-3 font-medium">Timestamp</th>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Resource</th>
              <th className="px-4 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b">
                <td className="px-4 py-3 text-xs text-gray-500">
                  {log.createdAt.toISOString()}
                </td>
                <td className="px-4 py-3">
                  {log.userName ?? log.userEmail ?? "system"}
                </td>
                <td className="px-4 py-3">
                  <Badge>{log.action}</Badge>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {log.resourceType}
                  {log.resourceId && ` / ${log.resourceId.slice(0, 8)}...`}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {log.ipAddress ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
