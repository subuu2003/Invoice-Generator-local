// src/pages/SignIn.jsx
import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { loginUser, socialLogin, logoutLocal } from "../lib/auth";
import Logo from "../components/Logo";
import GoogleAuth from "../components/GoogleAuth";
import { FiMail, FiLock } from "react-icons/fi";

export default function SignIn() {
  const nav = useNavigate();
  const location = useLocation();

  const fromSignup = location.state?.signupSuccess || false;
  const initialEmail = location.state?.email || "";

  const [username, setUsername] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(
    fromSignup ? "Account created! Please sign in." : ""
  );
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);

  // 🔐 Whenever user hits the SignIn page, clear any existing auth tokens
  useEffect(() => {
    logoutLocal();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSuccess(""); // clear success message once user starts logging in
    setLoading(true);

    try {
      await loginUser({ username, password });
      nav("/app");
    } catch (err) {
      setError(err?.message || "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  async function onGoogleSuccess(resp) {
    setSocialLoading(true);
    setError("");
    setSuccess("");

    try {
      const cred = resp?.credential;
      const payload = JSON.parse(
        atob(cred.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
      );

      if (typeof socialLogin === "function") {
        await socialLogin({ provider: "google", token: cred, profile: payload });
        nav("/app");
      } else {
        await loginUser({ username: payload.email, password: "google-oauth" });
        nav("/app");
      }
    } catch (err) {
      console.error("Google sign-in error", err);
      setError("Google sign-in failed.");
    } finally {
      setSocialLoading(false);
    }
  }

  function onGoogleError(err) {
    console.error("Google SDK error", err);
    setError("Google sign-in unavailable");
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center px-4"
      style={{
        // use same bg as signup if you want: "/signup-bg.jpg"
        backgroundImage: 'url("/signin-bg.jpg")',
      }}
    >
      {/* light overlay like signup */}
      <div className="absolute inset-0 bg-white/40" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-5xl grid lg:grid-cols-2 gap-10 items-center"
      >
        {/* LEFT: same marketing block as SignUp */}
        <div className="hidden lg:block">
          <div className="flex items-center gap-3 mb-6">
            <Logo size={48} />
            <div>
              <div className="text-xl font-semibold text-slate-800">
                Di Invoice
              </div>
              <div className="text-sm text-slate-500">
                Smarter invoicing for your business
              </div>
            </div>
          </div>

          <h1 className="text-3xl font-semibold text-slate-900 leading-snug mb-3">
            Welcome back to{" "}
            <span className="text-blue-600">easy invoicing</span>
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed max-w-md">
            Pick up where you left off. Manage customers, create professional
            invoices and track payments — all from one clean dashboard.
          </p>
        </div>

        {/* RIGHT: form card – same style as SignUp card */}
        <div className="flex justify-center">
          <motion.div
            whileHover={{ scale: 1.01 }}
            transition={{ duration: 0.15 }}
            className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-7"
          >
            {/* header (mobile logo) */}
            <div className="flex items-center gap-3 mb-5 lg:hidden">
              <Logo size={40} />
              <div>
                <div className="text-lg font-semibold text-slate-800">
                  Di Invoice
                </div>
                <div className="text-xs text-slate-500">
                  Smarter invoicing for your business
                </div>
              </div>
            </div>

            <h2 className="text-xl font-semibold text-slate-900 mb-1">
              Sign in to your account
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Use your registered username & password
            </p>

            {success && (
              <div className="mb-3 rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
                {success}
              </div>
            )}

            {error && (
              <div className="mb-3 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={submit} className="space-y-3">
              {/* username */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiMail />
                </span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-9 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Email address or username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                />
              </div>

              {/* password */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiLock />
                </span>
                <input
                  type={showPass ? "text" : "password"}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-16 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>

              {/* remember + forgot (simple row) */}
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300"
                  />
                  <span>Remember me</span>
                </label>
                <Link to="/forgot" className="hover:underline">
                  Forgot password?
                </Link>
              </div>

              {/* sign in button */}
              <button
                type="submit"
                className="mt-2 w-full rounded-lg bg-blue-600 text-white text-sm font-medium py-3 shadow-sm hover:bg-blue-700 focus:ring-2 focus:ring-blue-200 disabled:opacity-60 disabled:cursor-not-allowed transition"
                disabled={loading}
              >
                {loading ? "Signing in…" : "Sign In"}
              </button>
            </form>

            {/* divider + google like signup */}
            <div className="flex items-center gap-3 my-4">
              <hr className="flex-1 border-slate-200" />
              <span className="text-xs text-slate-400">or sign in using</span>
              <hr className="flex-1 border-slate-200" />
            </div>

            <GoogleAuth onSuccess={onGoogleSuccess} onError={onGoogleError} />
            {socialLoading && (
              <div className="text-xs text-slate-500 mt-2 text-center">
                Signing in with Google…
              </div>
            )}

            <p className="mt-4 text-xs text-center text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                to="/signup"
                className="text-blue-600 font-medium hover:underline"
              >
                Sign up now
              </Link>
            </p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
