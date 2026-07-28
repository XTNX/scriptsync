import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { assertCan } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";

const ROLE_VARIANT = {
  studio_admin: "destructive",
  project_manager: "warning",
  translator: "default",
  reviewer: "success",
  voice_director: "outline",
} as const;

export default async function UsersPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login");

  try {
    assertCan(session.role, "user:manage");
  } catch {
    redirect("/dashboard");
  }

  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      totpEnabled: users.totpEnabled,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.companyId, session.companyId));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-gray-600">
          Manage team members and roles ({allUsers.length} users)
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">TOTP</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Login</th>
            </tr>
          </thead>
          <tbody>
            {allUsers.map((user) => (
              <tr key={user.id} className="border-b">
                <td className="px-4 py-3 font-medium">{user.name}</td>
                <td className="px-4 py-3 text-gray-600">{user.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={ROLE_VARIANT[user.role] ?? "outline"}>
                    {user.role.replace("_", " ")}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {user.totpEnabled ? (
                    <span className="text-green-600">Enabled</span>
                  ) : (
                    <span className="text-gray-400">Off</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {user.isActive ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="destructive">Disabled</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {user.lastLoginAt?.toISOString().slice(0, 16).replace("T", " ") ?? "Never"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
