import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "./http-error.js";

let client = null;

export const getGemini = () => {
  if (!env.geminiApiKey) {
    throw new AppError(
      503,
      "AI_UNAVAILABLE",
      "The AI assistant is not set up yet.",
    );
  }
  client ??= new GoogleGenAI({ apiKey: env.geminiApiKey });
  return client;
};
