import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { users, magicLinks } from "@/lib/db/schema";
import { eq, and, isNull, gt } from "drizzle-orm";
import { magicLinkVerifySchema } from "@/lib/dto/auth";
import { signToken } from "@/lib/auth/jwt";
import { COOKIE_NAME } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/audit/logger";
import { handleError } from "@/lib/api/response";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token } = magicLinkVerifySchema.parse(body);

    const link = await db.query.magicLinks.findFirst({
      where: and(
        eq(magicLinks.token, token),
        isNull(magicLinks.usedAt),
        gt(magicLinks.expiresAt, new Date()),
      ),
    });

    if (!link) {
      return NextResponse.json(
        { error: "Invalid or expired link" },
        { status: 401 },
      );
    }

    // Mark link as used
    await db
      .update(magicLinks)
      .set({ usedAt: new Date() })
      .where(eq(magicLinks.id, link.id));

    const user = await db.query.users.findFirst({
      where: eq(users.id, link.userId),
      with: { company: true },
    });

    if (!user || !user.company) {
      return NextResponse.json({ error: "User not found" }, { status: 401 });
    }

    // Check if TOTP is required
    if (user.totpEnabled) {
      // Return a short-lived pre-auth token for TOTP step
      const preAuthToken = await signToken({
        sub: user.id,
        email: user.email,
        role: user.role,
        companyId: user.companyId,
      });

      return NextResponse.json({ requireTotp: true, preAuthToken });
    }

    const jwt = await signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
    });

    // Update last login
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    await writeAuditLog(
      { sub: user.id, email: user.email, role: user.role, companyId: user.companyId, iat: 0, exp: 0 },
      {
        action: "login",
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
    );

    const response = NextResponse.json({ success: true });
    response.cookies.set(COOKIE_NAME, jwt, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 86400, // 24h
      path: "/",
    });

    return response;
  } catch (error) {
    return handleError(error);
  }
}
