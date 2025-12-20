// src/components/Logo.jsx
import React from "react";

export default function Logo({ size = 48 }) {
  return (
    <img
      src="/logo.png"
      alt="Di Invoice Logo"
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        borderRadius: 8,
        display: "block"
      }}
    />
  );
}
