// src/components/modals/ProfileModal.jsx
import React, { useState } from "react";
import { updateMyProfile } from "../../api/profileApi";

export default function ProfileModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState({
    fullName: initial.fullName || "",
    company: initial.company || "",
    email: initial.email || "",
    phone: initial.phone || "",
    city: initial.city || "",
    state: initial.state || "",
    country: initial.country || "",
    countryCode: initial.countryCode || "",
    stateCode: initial.stateCode || "",
    gstin: initial.gstin || ""
  });

  const [saving, setSaving] = useState(false);

  async function handleSave() {
    try {
      setSaving(true);
      const updated = await updateMyProfile(form);
      onSave(updated);       // update parent immediately
      onClose();
    } catch (err) {
      console.error("Profile update failed", err);
      alert("Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 grid place-items-center p-4 z-50">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Edit Profile</h3>
          <button className="btn" onClick={onClose}>✕</button>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          {Object.keys(form).map((key) => (
            <input
              key={key}
              className="input"
              placeholder={key}
              value={form[key]}
              onChange={(e) =>
                setForm({ ...form, [key]: e.target.value })
              }
            />
          ))}
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
