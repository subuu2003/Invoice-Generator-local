// src/lib/storage.js
import { getCurrentUser } from "./auth";

/**
 * Namespace keys per user
 */
export function nsKeys() {
  const u = getCurrentUser();
  const ns = u?.username ? `:${u.username}` : "";
  return {
    invoice:  `invoice:full${ns}`,
    clients:  `invoice:clients${ns}`,
    stateCode:`invoice:stateCode${ns}`,
    logo:     `invoice:logo${ns}`,
    history:  `history${ns}`,
  };
}

/**
 * Load JSON from storage with fallback
 */
export const load = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

/**
 * Save JSON
 */
export const save = (key, value) =>
  localStorage.setItem(key, JSON.stringify(value));
