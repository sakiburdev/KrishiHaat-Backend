import "dotenv/config";

const requireEnv = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const stripTrailingSlash = (url) => url.replace(/\/$/, "");
const isProduction = process.env.NODE_ENV === "production";

const productionUrl = (name, value) => {
  if (!value) {
    throw new Error(`Missing required production environment variable: ${name}`);
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid URL.`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`${name} must use https in production.`);
  }
  if (
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "::1"
  ) {
    throw new Error(`${name} must not point to localhost in production.`);
  }
  return stripTrailingSlash(value);
};

const resolveUrl = (name, productionValue, devValue) =>
  isProduction
    ? productionUrl(name, productionValue)
    : stripTrailingSlash(devValue);

const betterAuthUrl = resolveUrl(
  "BETTER_AUTH_URL",
  process.env.BETTER_AUTH_URL,
  process.env.BETTER_AUTH_URL || "http://localhost:5000",
);
const serverUrl = resolveUrl(
  "SERVER_URL",
  process.env.SERVER_URL,
  process.env.SERVER_URL || betterAuthUrl,
);
const clientUrl = resolveUrl(
  "CLIENT_URL",
  process.env.CLIENT_URL,
  process.env.CLIENT_URL || "http://localhost:3000",
);

const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";
if (isProduction && !stripeWebhookSecret) {
  throw new Error(
    "Missing required production environment variable: STRIPE_WEBHOOK_SECRET",
  );
}

const bdtToUsdRate = Number(process.env.BDT_TO_USD_RATE) || 120;
if (!(bdtToUsdRate > 0)) {
  throw new Error("BDT_TO_USD_RATE must be a positive number.");
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,

  betterAuthUrl,
  serverUrl,
  clientUrl,

  mongodbUri: requireEnv("MONGODB_URI"),

  betterAuthSecret: requireEnv("BETTER_AUTH_SECRET"),

  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,

  stripeSecretKey: requireEnv("STRIPE_SECRET_KEY"),
  stripeWebhookSecret,
  bdtToUsdRate,

  geminiApiKey: process.env.GEMINI_API_KEY,
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
};
