import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { users, magicLinks } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { loginRequestSchema } from "@/lib/dto/auth";
import { handleError } from "@/lib/api/response";
import { logger } from "@/lib/logger";
import { randomBytes } from "crypto";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = loginRequestSchema.parse(body);

    const user = await db.query.users.findFirst({
      where: and(eq(users.email, email), eq(users.isActive, true)),
    });

    // Always return success to prevent email enumeration
    if (!user) {
      logger.warn({ email }, "Login attempt for non-existent user");
      return NextResponse.json({
        message: "If the email exists, a magic link has been sent",
      });
    }

    const token = randomBytes(48).toString("base64url");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await db.insert(magicLinks).values({
      userId: user.id,
      token,
      expiresAt,
    });

    // In production: send email via SES/SendGrid
    // For demo: log the magic link
    const magicLinkUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/verify?token=${token}`;
    logger.info({ email, magicLinkUrl }, "Magic link generated");

    return NextResponse.json({
      message: "If the email exists, a magic link has been sent",
      // Demo only — remove in production
      _debug: { magicLinkUrl },
    });
  } catch (error) {
    return handleError(error);
  }
}
