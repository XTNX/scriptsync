import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import * as schema from "./schema";
import { randomBytes } from "crypto";

async function seed() {
  const client = postgres(process.env.DATABASE_URL!);
  const db = drizzle(client, { schema });

  console.log("Seeding database...");

  // Clean existing demo data (bottom-up to respect FK constraints)
  const existing = await db.query.companies.findFirst({
    where: (c, { eq: e }) => e(c.slug, "demo-studio"),
  });
  if (existing) {
    await db.delete(schema.auditLogs).where(eq(schema.auditLogs.companyId, existing.id));
    await db.delete(schema.webhookEndpoints).where(eq(schema.webhookEndpoints.companyId, existing.id));
    // translations, voiceAnnotations → segments → episodes → projects
    const projRows = await db.select({ id: schema.projects.id }).from(schema.projects).where(eq(schema.projects.companyId, existing.id));
    for (const p of projRows) {
      const epRows = await db.select({ id: schema.episodes.id }).from(schema.episodes).where(eq(schema.episodes.projectId, p.id));
      for (const ep of epRows) {
        const segRows = await db.select({ id: schema.segments.id }).from(schema.segments).where(eq(schema.segments.episodeId, ep.id));
        for (const s of segRows) {
          await db.delete(schema.voiceAnnotations).where(eq(schema.voiceAnnotations.segmentId, s.id));
          await db.delete(schema.translations).where(eq(schema.translations.segmentId, s.id));
        }
        await db.delete(schema.segments).where(eq(schema.segments.episodeId, ep.id));
      }
      await db.delete(schema.episodes).where(eq(schema.episodes.projectId, p.id));
    }
    await db.delete(schema.projects).where(eq(schema.projects.companyId, existing.id));
    await db.delete(schema.magicLinks);
    await db.delete(schema.users).where(eq(schema.users.companyId, existing.id));
    await db.delete(schema.companies).where(eq(schema.companies.id, existing.id));
    console.log("Cleaned existing demo data");
  }

  // Create demo company
  const [company] = await db
    .insert(schema.companies)
    .values({
      name: "Demo Studio",
      slug: "demo-studio",
      webhookSecret: randomBytes(32).toString("hex"),
    })
    .returning();

  console.log("Created company:", company.id);

  // Create users for each role
  const userDefs = [
    { email: "admin@demo.studio", name: "Alice Admin", role: "studio_admin" as const },
    { email: "pm@demo.studio", name: "Bob Manager", role: "project_manager" as const },
    { email: "translator@demo.studio", name: "Carol Translator", role: "translator" as const },
    { email: "reviewer@demo.studio", name: "Dave Reviewer", role: "reviewer" as const },
    { email: "director@demo.studio", name: "Eve Director", role: "voice_director" as const },
  ];

  const createdUsers = await db
    .insert(schema.users)
    .values(userDefs.map((u) => ({ ...u, companyId: company.id })))
    .returning();

  console.log("Created users:", createdUsers.length);

  const admin = createdUsers[0];
  const pm = createdUsers[1];
  const translator = createdUsers[2];
  const reviewer = createdUsers[3];
  const director = createdUsers[4];

  // Create demo project
  const [project] = await db
    .insert(schema.projects)
    .values({
      companyId: company.id,
      title: "Frozen III — Russian Dub",
      sourceLanguage: "en",
      targetLanguage: "ru",
      status: "in_progress",
      clientName: "Disney",
      createdById: admin.id,
      deadline: new Date("2026-09-15"),
      description:
        "Russian dubbing of Frozen III feature film. Target: theatrical release CIS territories. TPN-grade security required for all media assets.",
    })
    .returning();

  console.log("Created project:", project.id);

  // Create episode
  const [episode] = await db
    .insert(schema.episodes)
    .values({
      projectId: project.id,
      title: "Episode 1 — The Awakening",
      episodeNumber: 1,
      durationMs: 25 * 60 * 1000,
    })
    .returning();

  // Create segments
  const segmentDefs = [
    { startMs: 0, endMs: 3500, sourceText: "In the beginning, there was nothing but ice and snow.", characterName: "Narrator" },
    { startMs: 3500, endMs: 7200, sourceText: "But deep within the mountain, something stirred.", characterName: "Narrator" },
    { startMs: 7200, endMs: 11000, sourceText: "I can feel it. The magic is returning.", characterName: "Elsa" },
    { startMs: 11000, endMs: 15000, sourceText: "We need to warn the kingdom before it's too late.", characterName: "Anna" },
    { startMs: 15000, endMs: 19500, sourceText: "There's no time. The frost is already spreading.", characterName: "Kristoff" },
  ];

  const segmentRows = await db
    .insert(schema.segments)
    .values(segmentDefs.map((s, i) => ({ ...s, episodeId: episode.id, orderIndex: i })))
    .returning();

  // Create translations for first 3 segments
  const translationDefs = [
    { segmentId: segmentRows[0].id, text: "В начале не было ничего, кроме льда и снега.", status: "approved" as const, translatorId: translator.id, reviewerId: reviewer.id },
    { segmentId: segmentRows[1].id, text: "Но глубоко в горе что-то зашевелилось.", status: "reviewing" as const, translatorId: translator.id },
    { segmentId: segmentRows[2].id, text: "Я чувствую это. Магия возвращается.", status: "translated" as const, translatorId: translator.id },
  ];

  await db.insert(schema.translations).values(translationDefs);

  // Create webhook endpoint
  await db.insert(schema.webhookEndpoints).values({
    companyId: company.id,
    url: "https://hooks.example.com/scriptsync",
    secret: randomBytes(32).toString("hex"),
    events: [
      "project.created",
      "translation.submitted",
      "translation.approved",
      "audio.recorded",
    ],
  });

  console.log("Created webhook endpoint");

  // Create audit log entries
  const now = Date.now();
  const auditEntries = [
    { userId: admin.id, action: "create_project" as const, resourceType: "project", resourceId: project.id, createdAt: new Date(now - 7 * 86400000) },
    { userId: admin.id, action: "login" as const, createdAt: new Date(now - 6 * 86400000) },
    { userId: translator.id, action: "login" as const, createdAt: new Date(now - 5 * 86400000) },
    { userId: translator.id, action: "edit_translation" as const, resourceType: "translation", createdAt: new Date(now - 4 * 86400000) },
    { userId: translator.id, action: "edit_translation" as const, resourceType: "translation", createdAt: new Date(now - 3 * 86400000) },
    { userId: reviewer.id, action: "login" as const, createdAt: new Date(now - 2 * 86400000) },
    { userId: reviewer.id, action: "approve_segment" as const, resourceType: "translation", createdAt: new Date(now - 86400000) },
    { userId: director.id, action: "login" as const, createdAt: new Date(now - 3600000) },
    { userId: director.id, action: "record_audio" as const, resourceType: "voice_annotation", createdAt: new Date(now - 1800000) },
    { userId: pm.id, action: "login" as const, createdAt: new Date(now - 600000) },
  ];

  await db.insert(schema.auditLogs).values(
    auditEntries.map((e) => ({
      companyId: company.id,
      ...e,
    })),
  );

  console.log("Created", auditEntries.length, "audit log entries");

  console.log("Seed complete!");
  await client.end();
}

seed().catch(console.error);
