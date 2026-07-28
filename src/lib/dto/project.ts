import { z } from "zod";

export const createProjectSchema = z.object({
  title: z.string().min(1).max(500),
  sourceLanguage: z.string().min(2).max(10),
  targetLanguage: z.string().min(2).max(10),
  clientName: z.string().max(255).optional(),
  deadline: z.string().datetime().optional(),
  description: z.string().max(5000).optional(),
});

export const updateProjectSchema = createProjectSchema.partial().extend({
  status: z
    .enum(["draft", "in_progress", "review", "approved", "archived"])
    .optional(),
});

export const createEpisodeSchema = z.object({
  title: z.string().min(1).max(500),
  episodeNumber: z.number().int().positive(),
});

export const createSegmentSchema = z.object({
  orderIndex: z.number().int().min(0),
  startMs: z.number().int().min(0),
  endMs: z.number().int().min(0),
  sourceText: z.string().min(1),
  characterName: z.string().max(255).optional(),
  notes: z.string().optional(),
});

export const updateTranslationSchema = z.object({
  text: z.string().min(1),
});

export const reviewTranslationSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  reviewNote: z.string().max(2000).optional(),
});

export const projectListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum(["draft", "in_progress", "review", "approved", "archived"])
    .optional(),
  search: z.string().max(255).optional(),
});

export type CreateProject = z.infer<typeof createProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type CreateEpisode = z.infer<typeof createEpisodeSchema>;
export type CreateSegment = z.infer<typeof createSegmentSchema>;
export type UpdateTranslation = z.infer<typeof updateTranslationSchema>;
export type ReviewTranslation = z.infer<typeof reviewTranslationSchema>;
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;
