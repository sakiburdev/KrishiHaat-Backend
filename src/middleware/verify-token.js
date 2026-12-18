import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../config/env.js";
import { AppError } from "../lib/http-error.js";

const jwks = createRemoteJWKSet(new URL(`${env.betterAuthUrl}/api/auth/jwks`));

export const verifyToken = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication token is missing.");
  }

  let payload;

  try {
    ({ payload } = await jwtVerify(token, jwks, {
      issuer: env.betterAuthUrl,
      audience: env.betterAuthUrl,
    }));
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Invalid or expired token.");
  }

  if (typeof payload.email !== "string") {
    throw new AppError(401, "UNAUTHORIZED", "Invalid token payload.");
  }

  req.user = { email: payload.email.toLowerCase() };
  next();
};
