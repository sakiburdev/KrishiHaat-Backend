import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { authDb } from "../config/db.js";
import { env } from "../config/env.js";
import { ROLES, SIGNUP_ROLES } from "./roles.js";
import { DISTRICTS } from "./constants.js";

const googleEnabled = Boolean(env.googleClientId && env.googleClientSecret);

export const auth = betterAuth({
  baseURL: env.betterAuthUrl,
  secret: env.betterAuthSecret,
  database: mongodbAdapter(authDb),
  trustedOrigins: [env.clientUrl],
  advanced: {
    useSecureCookies: env.isProduction,
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },

  ...(googleEnabled && {
    socialProviders: {
      google: {
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
      },
    },
  }),

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: ROLES.USER,
        input: true,
      },
      phone: { type: "string", required: false, input: true },
      district: { type: "string", required: false, input: true },
      address: { type: "string", required: false, input: true },
      farmName: { type: "string", required: false, input: true },
      isVerified: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const isSignUp = ctx.path === "/sign-up/email";
      const isChangePassword = ctx.path === "/change-password";
      if (!isSignUp && !isChangePassword) return;

      const password = isSignUp ? ctx.body?.password : ctx.body?.newPassword;
      const strong =
        typeof password === "string" &&
        password.length >= 6 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password);

      if (!strong) {
        throw new APIError("BAD_REQUEST", {
          message:
            "Password must be at least 6 characters and include an uppercase and a lowercase letter.",
        });
      }

      if (
        isChangePassword &&
        typeof ctx.body?.currentPassword === "string" &&
        ctx.body.currentPassword === ctx.body.newPassword
      ) {
        throw new APIError("BAD_REQUEST", {
          message: "New password must be different from your current password.",
        });
      }
    }),
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const role = SIGNUP_ROLES.includes(user.role)
            ? user.role
            : ROLES.USER;

          if (user.district && !DISTRICTS.includes(user.district)) {
            throw new APIError("BAD_REQUEST", {
              message: "Please select a valid district.",
            });
          }

          const data = { ...user, role, isVerified: false };

          if (role === ROLES.OPERATOR) {
            const farmName = user.farmName?.trim();
            if (!farmName) {
              throw new APIError("BAD_REQUEST", {
                message: "Farm / group name is required for operators.",
              });
            }
            data.farmName = farmName;
          } else {
            data.farmName = undefined;
          }

          return { data };
        },
      },
      update: {
        before: async (data) => {
          const { role, isVerified, ...safeData } = data;
          return { data: safeData };
        },
      },
    },
  },

  plugins: [
    jwt({
      jwt: {
        expirationTime: "3d",
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
  ],
});
