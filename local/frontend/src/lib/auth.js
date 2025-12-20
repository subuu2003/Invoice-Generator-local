// src/lib/auth.js
// Modern JWT-based authentication utilities used across the UI.
// Consolidated & hardened version used across the frontend.

import { BASE_URL } from "../config";
// optional Firebase logout helper — safe no-op if not configured
// import { logoutFirebase } from "../firebase"; // uncomment if you have firebase and export logoutFirebase

const TOKEN_KEY = "auth:token";
const REFRESH_KEY = "auth:refresh";
const CURRENT_KEY = "auth:currentUser";
const PROFILE_KEY = "auth:profile";

// -----------------------------------------------
// LOGIN via Django JWT (/api/token/)
// -----------------------------------------------
export async function loginUser({ username, password }) {
  const res = await fetch(`${BASE_URL}/api/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

  const data = await res.json();

  if (!res.ok) {
    // try to surface sensible message
    const msg =
      data.detail ||
      (data.non_field_errors && data.non_field_errors.join(", ")) ||
      JSON.stringify(data);
    throw new Error(msg || "Login failed.");
  }

  const { access, refresh } = data;

  // Save tokens exactly where the UI expects them
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(CURRENT_KEY, JSON.stringify({ username }));

  // Load profile from backend after login (best-effort)
  try {
    const profile = await getUserProfile();
    console.log("Profile loaded after login:", profile);
  } catch (error) {
    console.log("Profile load after login failed:", error);
  }

  return { username };
}

// -----------------------------------------------
// REGISTER user via Django (/api/register/)
// -----------------------------------------------
export async function createUser({ username, password, profile }) {
  const res = await fetch(`${BASE_URL}/api/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      password,
      profile: profile || {},
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    const msg = data.detail || JSON.stringify(data);
    throw new Error(msg || "Registration failed.");
  }

  return data;
}

// -----------------------------------------------
// LOGOUT HELPERS
// -----------------------------------------------

/**
 * Remove authentication keys only (local)
 */
export function logoutLocal() {
  // Current auth keys
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(CURRENT_KEY);
  localStorage.removeItem(PROFILE_KEY);

  // Old / legacy / fallback keys (if any)
  localStorage.removeItem("token");
  localStorage.removeItem("refresh");
  localStorage.removeItem("user");
  localStorage.removeItem("profile");
  localStorage.removeItem("undefined");
}

/**
 * Full logout: clear local storage + sign out from Firebase (if enabled).
 * You can `await logout()` in components.
 */
export async function logout() {
  try {
    logoutLocal();
    // If you have Firebase integration, export logoutFirebase from your firebase file
    // and uncomment the import at top. If not present, this call should not run.
    if (typeof window !== "undefined" && window.__logoutFirebase) {
      // noop — reserved if you want to wire in firebase via global for backward compat
      try {
        await window.__logoutFirebase();
      } catch (e) {
        /* ignore */
      }
    } else {
      // If you imported logoutFirebase, call it:
      // await logoutFirebase();
    }
  } catch (error) {
    console.error("Error during logout (safe to ignore):", error);
  }
}

// -----------------------------------------------
// GET currently logged-in username
// -----------------------------------------------
export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_KEY)) || null;
  } catch {
    return null;
  }
}

// -----------------------------------------------
// PROFILE storage with backend sync
// -----------------------------------------------
export async function setUserProfile(profile) {
  // Save to localStorage for immediate access
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile || {}));

  // Also save to backend if user is authenticated
  try {
    const token = getAccessToken();
    if (token && profile) {
      const response = await fetch(`${BASE_URL}/api/profiles/me/`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(profile),
      });

      if (response.ok) {
        console.log("Profile saved to backend successfully");
        const backendProfile = await response.json();
        // Update localStorage with the exact data from backend
        localStorage.setItem(PROFILE_KEY, JSON.stringify(backendProfile));
        return backendProfile;
      } else {
        console.warn("Backend profile save failed with status:", response.status);
      }
    }
  } catch (error) {
    console.log("Backend profile save failed, using local only:", error);
  }

  return profile;
}

export async function getUserProfile() {
  // First try backend
  try {
    const token = getAccessToken();
    if (token) {
      const response = await fetch(`${BASE_URL}/api/profiles/me/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const backendProfile = await response.json();
        console.log("Loaded profile from backend:", backendProfile);

        // Sync to localStorage for offline access
        localStorage.setItem(PROFILE_KEY, JSON.stringify(backendProfile));
        return backendProfile;
      } else if (response.status === 404) {
        console.log("No profile found on backend, creating default...");
        // Create default profile on backend
        const defaultProfile = {
          fullName: "",
          company: "",
          email: "",
          phone: "",
          city: "",
          country: "",
          countryCode: "",
          state: "",
          stateCode: "",
          gstin: "",
        };
        return await setUserProfile(defaultProfile);
      }
    }
  } catch (error) {
    console.log("Backend profile load failed, trying local:", error);
  }

  // Fallback to localStorage
  try {
    const raw = localStorage.getItem(PROFILE_KEY) || "{}";
    const localProfile = JSON.parse(raw);

    // Migrate from old undefined key if exists
    if (!localProfile || Object.keys(localProfile).length === 0) {
      const fallback = localStorage.getItem("undefined");
      if (fallback) {
        console.log("Migrating profile from 'undefined' key...");
        const migrated = JSON.parse(fallback);
        localStorage.setItem(PROFILE_KEY, JSON.stringify(migrated));
        localStorage.removeItem("undefined");

        // Try to save migrated profile to backend
        try {
          await setUserProfile(migrated);
        } catch (e) {
          console.log("Failed to sync migrated profile to backend:", e);
        }
        return migrated;
      }
    }

    return localProfile;
  } catch (error) {
    console.error("Error loading local profile:", error);
    return {};
  }
}

// -----------------------------------------------
// Token utilities
// -----------------------------------------------
export const getAccessToken = () => localStorage.getItem(TOKEN_KEY);
export const getRefreshToken = () => localStorage.getItem(REFRESH_KEY);

// -----------------------------------------------
// Auth state helper
// -----------------------------------------------
export function isAuthenticated() {
  return !!getAccessToken() && !!getCurrentUser();
}

// -----------------------------------------------
// Profile sync utilities
// -----------------------------------------------
export async function syncProfileToBackend() {
  try {
    const localProfile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
    if (localProfile && Object.keys(localProfile).length > 0) {
      const result = await setUserProfile(localProfile);
      console.log("Profile synced to backend:", result);
      return result;
    }
  } catch (error) {
    console.error("Profile sync failed:", error);
  }
  return null;
}

export async function forceProfileRefresh() {
  try {
    const token = getAccessToken();
    if (token) {
      const response = await fetch(`${BASE_URL}/api/profiles/me/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const backendProfile = await response.json();
        localStorage.setItem(PROFILE_KEY, JSON.stringify(backendProfile));
        console.log("Profile forcefully refreshed from backend:", backendProfile);
        return backendProfile;
      }
    }
  } catch (error) {
    console.error("Force profile refresh failed:", error);
  }
  return null;
}

// -----------------------------------------------
// Simple social-login fallback (optional)
// -----------------------------------------------
export async function socialLogin({ provider, token, profile }) {
  // If you implement server-side social linking, call it here.
  // Fallback: create a local account-like entry (not implemented).
  const email = profile?.email;
  if (!email) throw new Error("No email from provider");
  // Implement as-needed.
}
