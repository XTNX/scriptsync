import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  pgEnum,
  integer,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  serial,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ───────────────────────────────────────────────

export const roleEnum = pgEnum("user_role", [
  "studio_admin",
  "project_manager",
  "translator",
  "reviewer",
  "voice_director",
]);

export const projectStatusEnum = pgEnum("project_status", [
  "draft",
  "in_progress",
  "review",
  "approved",
  "archived",
]);

export const segmentStatusEnum = pgEnum("segment_status", [
  "pending",
  "translating",
  "translated",
  "reviewing",
  "approved",
  "rejected",
]);

export const auditActionEnum = pgEnum("audit_action", [
  "login",
  "logout",
  "view_video",
  "download_media",
  "edit_translation",
  "approve_segment",
  "reject_segment",
  "record_audio",
  "create_project",
  "update_project",
  "delete_project",
  "invite_user",
  "remove_user",
  "webhook_sent",
]);

// ─── Multi-tenant root ──────────────────────────────────

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 63 }).notNull().unique(),
  logoUrl: text("logo_url"),
  webhookSecret: varchar("webhook_secret", { length: 128 }),
  maxUsers: integer("max_users").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ─── Users ───────────────────────────────────────────────

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    email: varchar("email", { length: 255 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    role: roleEnum("role").notNull().default("translator"),
    avatarUrl: text("avatar_url"),
    totpSecret: varchar("totp_secret", { length: 64 }),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_company_idx").on(t.email, t.companyId),
    index("users_company_idx").on(t.companyId),
    index("users_role_idx").on(t.role),
  ],
);

// ─── Magic Links ─────────────────────────────────────────

export const magicLinks = pgTable(
  "magic_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 128 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("magic_links_token_idx").on(t.token)],
);

// ─── Projects ────────────────────────────────────────────

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 500 }).notNull(),
    sourceLanguage: varchar("source_language", { length: 10 }).notNull(),
    targetLanguage: varchar("target_language", { length: 10 }).notNull(),
    status: projectStatusEnum("status").notNull().default("draft"),
    clientName: varchar("client_name", { length: 255 }),
    deadline: timestamp("deadline", { withTimezone: true }),
    description: text("description"),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("projects_company_idx").on(t.companyId),
    index("projects_status_idx").on(t.status),
    index("projects_deadline_idx").on(t.deadline),
  ],
);

// ─── Episodes ────────────────────────────────────────────

export const episodes = pgTable(
  "episodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 500 }).notNull(),
    episodeNumber: integer("episode_number").notNull(),
    durationMs: integer("duration_ms"),
    videoKey: varchar("video_key", { length: 1024 }),
    thumbnailKey: varchar("thumbnail_key", { length: 1024 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("episodes_project_idx").on(t.projectId),
    uniqueIndex("episodes_project_number_idx").on(
      t.projectId,
      t.episodeNumber,
    ),
  ],
);

// ─── Segments (timecoded script lines) ───────────────────

export const segments = pgTable(
  "segments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    episodeId: uuid("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    startMs: integer("start_ms").notNull(),
    endMs: integer("end_ms").notNull(),
    sourceText: text("source_text").notNull(),
    characterName: varchar("character_name", { length: 255 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("segments_episode_idx").on(t.episodeId),
    index("segments_episode_order_idx").on(t.episodeId, t.orderIndex),
    index("segments_timecode_idx").on(t.episodeId, t.startMs, t.endMs),
  ],
);

// ─── Translations ────────────────────────────────────────

export const translations = pgTable(
  "translations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => segments.id, { onDelete: "cascade" }),
    translatorId: uuid("translator_id").references(() => users.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    status: segmentStatusEnum("status").notNull().default("pending"),
    reviewerId: uuid("reviewer_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewNote: text("review_note"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("translations_segment_idx").on(t.segmentId),
    index("translations_translator_idx").on(t.translatorId),
    index("translations_status_idx").on(t.status),
    uniqueIndex("translations_segment_version_idx").on(
      t.segmentId,
      t.version,
    ),
  ],
);

// ─── Voice Annotations ───────────────────────────────────

export const voiceAnnotations = pgTable(
  "voice_annotations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => segments.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    audioKey: varchar("audio_key", { length: 1024 }).notNull(),
    durationMs: integer("duration_ms").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("voice_annotations_segment_idx").on(t.segmentId),
    index("voice_annotations_user_idx").on(t.userId),
  ],
);

// ─── Audit Logs ──────────────────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: auditActionEnum("action").notNull(),
    resourceType: varchar("resource_type", { length: 50 }),
    resourceId: uuid("resource_id"),
    metadata: jsonb("metadata"),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_logs_company_idx").on(t.companyId),
    index("audit_logs_user_idx").on(t.userId),
    index("audit_logs_action_idx").on(t.action),
    index("audit_logs_created_idx").on(t.createdAt),
    index("audit_logs_resource_idx").on(t.resourceType, t.resourceId),
  ],
);

// ─── Webhook Endpoints ───────────────────────────────────

export const webhookEndpoints = pgTable(
  "webhook_endpoints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    secret: varchar("secret", { length: 128 }).notNull(),
    events: jsonb("events").notNull().$type<string[]>(),
    isActive: boolean("is_active").notNull().default(true),
    lastDeliveredAt: timestamp("last_delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("webhook_endpoints_company_idx").on(t.companyId)],
);

// ─── Relations ───────────────────────────────────────────

export const companiesRelations = relations(companies, ({ many }) => ({
  users: many(users),
  projects: many(projects),
  auditLogs: many(auditLogs),
  webhookEndpoints: many(webhookEndpoints),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  company: one(companies, {
    fields: [users.companyId],
    references: [companies.id],
  }),
  magicLinks: many(magicLinks),
  translations: many(translations),
  voiceAnnotations: many(voiceAnnotations),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  company: one(companies, {
    fields: [projects.companyId],
    references: [companies.id],
  }),
  createdBy: one(users, {
    fields: [projects.createdById],
    references: [users.id],
  }),
  episodes: many(episodes),
}));

export const episodesRelations = relations(episodes, ({ one, many }) => ({
  project: one(projects, {
    fields: [episodes.projectId],
    references: [projects.id],
  }),
  segments: many(segments),
}));

export const segmentsRelations = relations(segments, ({ one, many }) => ({
  episode: one(episodes, {
    fields: [segments.episodeId],
    references: [episodes.id],
  }),
  translations: many(translations),
  voiceAnnotations: many(voiceAnnotations),
}));

export const translationsRelations = relations(translations, ({ one }) => ({
  segment: one(segments, {
    fields: [translations.segmentId],
    references: [segments.id],
  }),
  translator: one(users, {
    fields: [translations.translatorId],
    references: [users.id],
  }),
}));

export const voiceAnnotationsRelations = relations(
  voiceAnnotations,
  ({ one }) => ({
    segment: one(segments, {
      fields: [voiceAnnotations.segmentId],
      references: [segments.id],
    }),
    user: one(users, {
      fields: [voiceAnnotations.userId],
      references: [users.id],
    }),
  }),
);
