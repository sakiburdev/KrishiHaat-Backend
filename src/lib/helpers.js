import { randomBytes } from "node:crypto";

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
