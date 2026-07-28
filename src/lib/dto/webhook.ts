import { z } from "zod";

export const webhookEventTypes = [
  "project.created",
  "project.updated",
  "project.status_changed",
  "translation.submitted",
  "translation.approved",
  "translation.rejected",
  "episode.created",
  "audio.recorded",
] as const;

export const createWebhookSchema = z.object({
  url: z.string().url("Must be a valid URL"),
  events: z.array(z.enum(webhookEventTypes)).min(1, "Select at least one event"),
});

export const updateWebhookSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(z.enum(webhookEventTypes)).min(1).optional(),
  isActive: z.boolean().optional(),
});

export type WebhookEventType = (typeof webhookEventTypes)[number];
export type CreateWebhook = z.infer<typeof createWebhookSchema>;
export type UpdateWebhook = z.infer<typeof updateWebhookSchema>;
