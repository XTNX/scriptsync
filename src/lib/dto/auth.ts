import { z } from "zod";

export const loginRequestSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const magicLinkVerifySchema = z.object({
  token: z.string().min(1, "Token is required"),
});

export const totpVerifySchema = z.object({
  code: z.string().length(6, "TOTP code must be 6 digits"),
});

export const tokenPayloadSchema = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  role: z.enum([
    "studio_admin",
    "project_manager",
    "translator",
    "reviewer",
    "voice_director",
  ]),
  companyId: z.string().uuid(),
  iat: z.number(),
  exp: z.number(),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type MagicLinkVerify = z.infer<typeof magicLinkVerifySchema>;
export type TotpVerify = z.infer<typeof totpVerifySchema>;
export type TokenPayload = z.infer<typeof tokenPayloadSchema>;
