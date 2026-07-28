import { getSession } from "@/lib/auth/session";
import { redirect, notFound } from "next/navigation";
import { assertCan } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { projects, episodes, segments, translations } from "@/lib/db/schema";
import { eq, and, count } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const STATUS_VARIANT = {
  draft: "outline",
  in_progress: "default",
  review: "warning",
  approved: "success",
  archived: "outline",
} as const;

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/auth/login");
  assertCan(session.role, "project:read");

  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, id),
      eq(projects.companyId, session.companyId),
    ),
    with: {
      createdBy: { columns: { id: true, name: true, email: true } },
      episodes: {
        orderBy: (ep, { asc }) => [asc(ep.episodeNumber)],
      },
    },
  });

  if (!project) notFound();

  // Count segments and translations per episode
  const episodeStats = await Promise.all(
    project.episodes.map(async (ep) => {
      const [segCount] = await db
        .select({ value: count() })
        .from(segments)
        .where(eq(segments.episodeId, ep.id));

      const [transCount] = await db
        .select({ value: count() })
        .from(translations)
        .innerJoin(segments, eq(translations.segmentId, segments.id))
        .where(eq(segments.episodeId, ep.id));

      return {
        episodeId: ep.id,
        segments: Number(segCount.value),
        translations: Number(transCount.value),
      };
    }),
  );

  const statsMap = new Map(episodeStats.map((s) => [s.episodeId, s]));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{project.title}</h1>
            <Badge variant={STATUS_VARIANT[project.status] ?? "outline"}>
              {project.status.replace("_", " ")}
            </Badge>
          </div>
          <p className="mt-1 text-gray-600">
            {project.sourceLanguage.toUpperCase()} → {project.targetLanguage.toUpperCase()}
            {project.clientName && <> &middot; Client: {project.clientName}</>}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/projects">Back to Projects</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Episodes</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{project.episodes.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Total Segments</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {episodeStats.reduce((sum, s) => sum + s.segments, 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <p className="text-sm text-gray-500">Translations Done</p>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {episodeStats.reduce((sum, s) => sum + s.translations, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {project.description && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-700">{project.description}</p>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="mb-4 text-lg font-semibold">Episodes</h2>
        {project.episodes.length === 0 ? (
          <p className="text-gray-500">No episodes yet.</p>
        ) : (
          <div className="space-y-3">
            {project.episodes.map((ep) => {
              const stats = statsMap.get(ep.id);
              return (
                <Card key={ep.id}>
                  <CardContent className="flex items-center justify-between py-4">
                    <div>
                      <p className="font-medium">
                        Ep. {ep.episodeNumber} — {ep.title}
                      </p>
                      <p className="text-sm text-gray-500">
                        {stats?.segments ?? 0} segments &middot;{" "}
                        {stats?.translations ?? 0} translated
                        {ep.durationMs && (
                          <> &middot; {Math.round(ep.durationMs / 60000)} min</>
                        )}
                      </p>
                    </div>
                    <Button size="sm" asChild>
                      <Link href={`/dashboard/projects/${id}/episodes/${ep.id}`}>
                        Open Player
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-gray-500">
            Project Info
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-gray-600">
          <p>Created by: {project.createdBy?.name ?? project.createdBy?.email ?? "—"}</p>
          <p>Created: {project.createdAt.toISOString().slice(0, 10)}</p>
          {project.deadline && (
            <p>Deadline: {project.deadline.toISOString().slice(0, 10)}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
