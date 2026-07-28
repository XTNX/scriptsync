import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import {
  projects,
  episodes,
  segments,
  translations,
  voiceAnnotations,
  auditLogs,
  users,
} from "@/lib/db/schema";
import { eq, count } from "drizzle-orm";

const ACTION_LABELS: Record<string, string> = {
  login: "User logged in",
  view_video: "Video viewed",
  edit_translation: "Translation submitted",
  approve_segment: "Translation approved",
  reject_segment: "Translation rejected",
  record_audio: "Audio recorded",
  create_project: "Project created",
  update_project: "Project updated",
  webhook_sent: "Webhook delivered",
};

function timeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/auth/login");

  const cid = session.companyId;

  const [
    [projectCount],
    [segmentCount],
    [reviewCount],
    [annotationCount],
    recentLogs,
  ] = await Promise.all([
    db
      .select({ value: count() })
      .from(projects)
      .where(eq(projects.companyId, cid)),
    db
      .select({ value: count() })
      .from(segments)
      .innerJoin(episodes, eq(segments.episodeId, episodes.id))
      .innerJoin(projects, eq(episodes.projectId, projects.id))
      .where(eq(projects.companyId, cid)),
    db
      .select({ value: count() })
      .from(translations)
      .innerJoin(segments, eq(translations.segmentId, segments.id))
      .innerJoin(episodes, eq(segments.episodeId, episodes.id))
      .innerJoin(projects, eq(episodes.projectId, projects.id))
      .where(eq(translations.status, "reviewing")),
    db.select({ value: count() }).from(voiceAnnotations),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        createdAt: auditLogs.createdAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(eq(auditLogs.companyId, cid))
      .orderBy(auditLogs.createdAt)
      .limit(8),
  ]);

  recentLogs.reverse();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-600">Welcome back, {session.email}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Active Projects</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{Number(projectCount.value)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Total Segments</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{Number(segmentCount.value)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Pending Reviews</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{Number(reviewCount.value)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Voice Annotations</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{Number(annotationCount.value)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-gray-400">No activity yet.</p>
          ) : (
            <div className="space-y-3">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </p>
                    <p className="text-xs text-gray-500">
                      {log.userName ?? log.userEmail ?? "System"}
                    </p>
                  </div>
                  <Badge variant="outline">{timeAgo(log.createdAt)}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Role & Permissions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <Badge>{session.role.replace("_", " ")}</Badge>
            <span className="text-sm text-gray-500">
              Company: {session.companyId}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
