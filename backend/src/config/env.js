// src/config/env.js
import "dotenv/config";

/**
 * Backward-compatible exports:
 * - env: plain object access (existing code)
 * - getEnv: strict getter with fallback + required checks (new code)
 */
export const env = process.env;

export function getEnv(key, fallback) {
  const value = process.env[key];
  if (value === undefined || value === "") {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing required env variable: ${key}`);
  }
  return value;
}
