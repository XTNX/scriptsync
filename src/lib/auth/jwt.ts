import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { TokenPayload } from "@/lib/dto/auth";

const secret = new TextEncoder().encode(process.env.JWT_SECRET);
const issuer = process.env.JWT_ISSUER ?? "scriptsync";

export async function signToken(
  payload: Omit<TokenPayload, "iat" | "exp">,
): Promise<string> {
  return new SignJWT(payload as unknown as JWTPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(issuer)
    .setExpirationTime(process.env.JWT_EXPIRY ?? "24h")
    .sign(secret);
}

export async function verifyToken(
  token: string,
): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret, { issuer });
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}
