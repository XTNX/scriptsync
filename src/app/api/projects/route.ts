import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { projects } from "@/lib/db/schema";
import { eq, and, ilike, desc, sql } from "drizzle-orm";
import {
  createProjectSchema,
  projectListQuerySchema,
} from "@/lib/dto/project";
import { assertCan } from "@/lib/auth/rbac";
import { writeAuditLog } from "@/lib/audit/logger";
import { dispatchWebhook } from "@/lib/webhooks/dispatch";
import { requireSession } from "@/lib/auth/session";
import { ok, created, handleError } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    assertCan(session.role, "project:read");

    const params = Object.fromEntries(request.nextUrl.searchParams);
    const query = projectListQuerySchema.parse(params);

    const conditions = [eq(projects.companyId, session.companyId)];
    if (query.status) conditions.push(eq(projects.status, query.status));
    if (query.search) conditions.push(ilike(projects.title, `%${query.search}%`));

    const where = and(...conditions);
    const offset = (query.page - 1) * query.limit;

    const [items, countResult] = await Promise.all([
      db.query.projects.findMany({
        where,
        orderBy: [desc(projects.createdAt)],
        limit: query.limit,
        offset,
        with: { createdBy: { columns: { id: true, name: true } } },
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(projects)
        .where(where),
    ]);

    return ok({
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: Number(countResult[0].count),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    assertCan(session.role, "project:create");

    const body = await request.json();
    const data = createProjectSchema.parse(body);

    const [project] = await db
      .insert(projects)
      .values({
        ...data,
        companyId: session.companyId,
        createdById: session.sub,
        deadline: data.deadline ? new Date(data.deadline) : undefined,
      })
      .returning();

    await writeAuditLog(session, {
      action: "create_project",
      resourceType: "project",
      resourceId: project.id,
    });

    await dispatchWebhook(session.companyId, "project.created", {
      projectId: project.id,
      title: project.title,
    });

    return created(project);
  } catch (error) {
    return handleError(error);
  }
}
