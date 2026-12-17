import "dotenv/config";

const requireEnv = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const stripTrailingSlash = (url) => url.replace(/\/$/, "");

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",

  betterAuthUrl: stripTrailingSlash(
    process.env.BETTER_AUTH_URL || "http://localhost:5000",
  ),
  clientUrl: stripTrailingSlash(
    process.env.CLIENT_URL || "http://localhost:3000",
  ),

  mongodbUri: requireEnv("MONGODB_URI"),

  betterAuthSecret: process.env.BETTER_AUTH_SECRET,

  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,

  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  bdtToUsdRate: Number(process.env.BDT_TO_USD_RATE) || 120,

  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
};
