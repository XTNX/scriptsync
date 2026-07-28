import Link from "next/link";
import type { TokenPayload } from "@/lib/dto/auth";
import { can } from "@/lib/auth/rbac";

interface SidebarProps {
  session: TokenPayload;
}

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/dashboard/projects", label: "Projects", icon: "📁" },
] as const;

const adminItems = [
  { href: "/dashboard/admin/users", label: "Users", icon: "👥", action: "user:manage" as const },
  { href: "/dashboard/admin/webhooks", label: "Webhooks", icon: "🔗", action: "webhook:manage" as const },
  { href: "/dashboard/admin/audit-log", label: "Audit Log", icon: "📋", action: "audit:read" as const },
] as const;

export function Sidebar({ session }: SidebarProps) {
  const visibleAdminItems = adminItems.filter((item) =>
    can(session.role, item.action),
  );

  return (
    <aside className="flex w-64 flex-col border-r bg-white">
      <div className="flex h-16 items-center gap-2 border-b px-4">
        <div className="h-8 w-8 rounded-lg bg-brand-600" />
        <span className="text-lg font-bold">ScriptSync</span>
      </div>

      <nav className="flex-1 space-y-1 px-2 py-4">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}

        {visibleAdminItems.length > 0 && (
          <>
            <div className="my-4 border-t" />
            <p className="px-3 text-xs font-semibold uppercase text-gray-400">
              Admin
            </p>
            {visibleAdminItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </>
        )}
      </nav>

      <div className="border-t p-4">
        <div className="text-sm font-medium">{session.email}</div>
        <div className="text-xs text-gray-500 capitalize">
          {session.role.replace("_", " ")}
        </div>
      </div>
    </aside>
  );
}
