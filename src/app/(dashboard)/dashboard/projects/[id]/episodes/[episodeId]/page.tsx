import { getSession } from "@/lib/auth/session";
import { redirect, notFound } from "next/navigation";
import { assertCan } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { episodes, segments, translations, projects } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { EpisodePlayerClient } from "./episode-player-client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function EpisodePlayerPage({
  params,
}: {
  params: Promise<{ id: string; episodeId: string }>;
}) {
  const { id: projectId, episodeId } = await params;
  const session = await getSession();
  if (!session) redirect("/auth/login");
  assertCan(session.role, "episode:read");

  const project = await db.query.projects.findFirst({
    where: and(eq(projects.id, projectId), eq(projects.companyId, session.companyId)),
  });
  if (!project) notFound();

  const episode = await db.query.episodes.findFirst({
    where: and(eq(episodes.id, episodeId), eq(episodes.projectId, projectId)),
  });
  if (!episode) notFound();

  const segmentRows = await db.query.segments.findMany({
    where: eq(segments.episodeId, episodeId),
    orderBy: (s, { asc }) => [asc(s.orderIndex)],
  });

  const segmentsWithTranslations = await Promise.all(
    segmentRows.map(async (seg) => {
      const translation = await db.query.translations.findFirst({
        where: eq(translations.segmentId, seg.id),
        orderBy: [desc(translations.version)],
      });

      return {
        id: seg.id,
        orderIndex: seg.orderIndex,
        startMs: seg.startMs,
        endMs: seg.endMs,
        sourceText: seg.sourceText,
        characterName: seg.characterName,
        translation: translation
          ? { id: translation.id, text: translation.text, status: translation.status }
          : null,
      };
    }),
  );

  const totalDurationMs = episode.durationMs ?? (
    segmentRows.length > 0
      ? Math.max(...segmentRows.map((s) => s.endMs))
      : 30000
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            {project.title} — Ep. {episode.episodeNumber}: {episode.title}
          </h1>
          <p className="text-gray-600">
            {project.sourceLanguage.toUpperCase()} → {project.targetLanguage.toUpperCase()}
            {" · "}{segmentRows.length} segments
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/dashboard/projects/${projectId}`}>Back to Project</Link>
        </Button>
      </div>

      <EpisodePlayerClient
        segments={segmentsWithTranslations}
        totalDurationMs={totalDurationMs}
        userEmail={session.email}
        userRole={session.role}
      />
    </div>
  );
}
