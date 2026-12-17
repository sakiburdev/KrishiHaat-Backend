import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { sendSuccess } from "./lib/http-error.js";
import { notFound } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get("/", (req, res) => {
  sendSuccess(res, {
    message: "KrishiHaat Server is running",
  });
});

app.use(async (req, res, next) => {
  await connectDB();
  next();
});

app.use(notFound);
app.use(errorHandler);

export default app;
