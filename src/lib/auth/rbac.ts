import type { TokenPayload } from "@/lib/dto/auth";

type Role = TokenPayload["role"];
type Action =
  | "project:create"
  | "project:read"
  | "project:update"
  | "project:delete"
  | "episode:create"
  | "episode:read"
  | "segment:read"
  | "translation:create"
  | "translation:update"
  | "translation:review"
  | "audio:record"
  | "audio:listen"
  | "user:manage"
  | "webhook:manage"
  | "audit:read";

const permissions: Record<Role, ReadonlySet<Action>> = {
  studio_admin: new Set<Action>([
    "project:create",
    "project:read",
    "project:update",
    "project:delete",
    "episode:create",
    "episode:read",
    "segment:read",
    "translation:create",
    "translation:update",
    "translation:review",
    "audio:record",
    "audio:listen",
    "user:manage",
    "webhook:manage",
    "audit:read",
  ]),
  project_manager: new Set<Action>([
    "project:create",
    "project:read",
    "project:update",
    "episode:create",
    "episode:read",
    "segment:read",
    "translation:review",
    "audio:listen",
    "audit:read",
  ]),
  translator: new Set<Action>([
    "project:read",
    "episode:read",
    "segment:read",
    "translation:create",
    "translation:update",
  ]),
  reviewer: new Set<Action>([
    "project:read",
    "episode:read",
    "segment:read",
    "translation:review",
    "audio:record",
    "audio:listen",
  ]),
  voice_director: new Set<Action>([
    "project:read",
    "episode:read",
    "segment:read",
    "translation:review",
    "audio:record",
    "audio:listen",
  ]),
};

export function can(role: Role, action: Action): boolean {
  return permissions[role]?.has(action) ?? false;
}

export function assertCan(role: Role, action: Action): void {
  if (!can(role, action)) {
    throw new ForbiddenError(
      `Role "${role}" is not allowed to perform "${action}"`,
    );
  }
}

export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

export type { Action, Role };
