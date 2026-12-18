import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { auth } from "./lib/auth.js";
import { sendSuccess } from "./lib/http-error.js";
import router from "./routes/index.js";
import { notFound } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);

app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
  sendSuccess(res, { message: "KrishiHaat Server is running" });
});

app.use(async (req, res, next) => {
  await connectDB();
  next();
});

app.use("/api", router);

app.use(notFound);
app.use(errorHandler);

export default app;
