import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

export const pick = (source, keys) => {
  if (!source || typeof source !== "object") return {};
  const result = {};
  for (const key of keys) {
    if (source[key] !== undefined) result[key] = source[key];
  }
  return result;
};

export const isObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const roundMoney = (value) => Math.round(value * 100) / 100;

export const generateTranId = () =>
  `KH-${Date.now()}-${randomBytes(4).toString("hex").toUpperCase()}`;

const paymentActionSignature = (tranId) =>
  createHmac("sha256", env.betterAuthSecret)
    .update(`payment-action:${tranId}`)
    .digest();

export const createPaymentActionToken = (tranId) =>
  paymentActionSignature(tranId).toString("base64url");

export const verifyPaymentActionToken = (tranId, token) => {
  if (typeof tranId !== "string" || !tranId || typeof token !== "string") {
    return false;
  }
  const expected = paymentActionSignature(tranId);
  const provided = Buffer.from(token, "base64url");
  return (
    provided.length === expected.length && timingSafeEqual(expected, provided)
  );
};
