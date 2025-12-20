// src/services/profile.js
import api from "../lib/api";

/**
 * Backend Profile Service
 */

// Get current user's profile from backend
export async function getBackendProfile() {
  try {
    const response = await api.get('/profiles/me/');
    return response.data;
  } catch (error) {
    console.error('Failed to fetch profile from backend:', error);
    return null;
  }
}

// Update current user's profile
export async function updateBackendProfile(profileData) {
  try {
    const response = await api.patch('/profiles/me/', profileData);
    return response.data;
  } catch (error) {
    console.error('Failed to update profile on backend:', error);
    throw error;
  }
}

// Sync local profile to backend
export async function syncProfileToBackend() {
  try {
    const localProfile = JSON.parse(localStorage.getItem('auth:profile') || '{}');
    if (localProfile && Object.keys(localProfile).length > 0) {
      const result = await updateBackendProfile(localProfile);
      console.log('Profile synced to backend:', result);
      return result;
    }
  } catch (error) {
    console.error('Profile sync failed:', error);
  }
  return null;
}