// src/components/GoogleAuth.jsx
import React, { useEffect, useRef, useState } from "react";

/*
Safe GoogleAuth component (client-side Google Identity Services).
- Set VITE_GOOGLE_CLIENT_ID in .env
- Props:
  - onSuccess(resp)  // receives credential response { credential }
  - onError(err)
  - buttonId (string) optional unique id for the rendered button (default: "google-btn")
  - theme ("outline" | "filled") optional
*/

export default function GoogleAuth({
  onSuccess = () => {},
  onError = () => {},
  buttonId = "google-btn",
  theme = "outline",
  width = "100%"
}) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
  const [sdkReady, setSdkReady] = useState(false);
  const [rendered, setRendered] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (!clientId) {
      console.warn("GoogleAuth: VITE_GOOGLE_CLIENT_ID not set.");
      onError(new Error("Missing Google Client ID"));
      return;
    }

    // load script only once
    if (!document.getElementById("google-identity")) {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.id = "google-identity";
      s.async = true;
      s.defer = true;
      s.onload = () => setSdkReady(true);
      s.onerror = (e) => {
        console.error("Google SDK failed to load", e);
        onError(e);
      };
      document.head.appendChild(s);
    } else {
      // script already present -> SDK available (maybe)
      setSdkReady(true);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  useEffect(() => {
    if (!sdkReady) return;
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      // some browsers may not expose instantly; short delay then error
      timeoutRef.current = setTimeout(() => {
        onError(new Error("Google SDK loaded but window.google not available"));
      }, 1200);
      return;
    }

    try {
      // Initialize only once per page
      if (!window.__di_invoice_gis_initialized) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => {
            onSuccess(resp);
          },
        });
        window.__di_invoice_gis_initialized = true;
      }

      // render button into our container (use unique container id)
      const container = document.getElementById(`${buttonId}-container`);
      if (container) {
        container.innerHTML = ""; // clear previous
        window.google.accounts.id.renderButton(container, {
          theme: theme === "filled" ? "filled_blue" : "outline",
          size: "large",
          width,
        });
        // mark as rendered and cancel fallback timer
        setRendered(true);
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
      } else {
        // no container found — try later once
        timeoutRef.current = setTimeout(() => {
          const c = document.getElementById(`${buttonId}-container`);
          if (c && window.google && window.google.accounts && window.google.accounts.id) {
            window.google.accounts.id.renderButton(c, {
              theme: theme === "filled" ? "filled_blue" : "outline",
              size: "large",
              width,
            });
            setRendered(true);
            clearTimeout(timeoutRef.current);
          } else {
            // fallback after a while
            setRendered(false);
          }
        }, 700);
      }
    } catch (err) {
      console.error("GoogleAuth render error", err);
      onError(err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sdkReady, buttonId, theme, width]);

  // fallback show: only show after SDK fails to render within 1s
  const [showFallback, setShowFallback] = useState(false);
  useEffect(() => {
    // if already rendered, don't show fallback
    if (rendered) return;
    const t = setTimeout(() => {
      if (!rendered) setShowFallback(true);
    }, 1000);
    return () => clearTimeout(t);
  }, [rendered]);

  const handleFallbackClick = () => {
    // let GIS prompt try to show one-tap/prompt
    try {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.prompt();
      } else {
        onError(new Error("Google SDK not loaded"));
      }
    } catch (err) {
      onError(err);
    }
  };

  return (
    <div className="w-full">
      <div id={`${buttonId}-container`} className="flex justify-center" />
      {showFallback && (
        <div className="mt-2">
          <button
            type="button"
            onClick={handleFallbackClick}
            className="btn w-full border rounded-lg px-3 py-2 flex items-center justify-center gap-2"
            aria-label="Sign in with Google"
          >
            <img src="/google-icon.png" alt="Google" style={{ width: 18, height: 18 }} />
            <span>Continue with Google</span>
          </button>
        </div>
      )}
    </div>
  );
}
