// src/pages/SignUp.jsx
import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { createUser, socialLogin, logoutLocal } from "../lib/auth";
import Logo from "../components/Logo";
import GoogleAuth from "../components/GoogleAuth";
import { getCountries, getStates, getCountry } from "country-state-picker";
import {
  FiUser,
  FiHome,
  FiPhone,
  FiMail,
  FiLock,
  FiMapPin,
} from "react-icons/fi";

export default function SignUp() {
  const nav = useNavigate();

  // 🔐 Clear any existing auth tokens when user opens SignUp
  useEffect(() => {
    logoutLocal();
  }, []);

  // existing fields
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");

  // new fields
  const allCountries = useMemo(() => getCountries(), []);
  const defaultCountry = useMemo(
    () => getCountry("+91") || allCountries[0],
    [allCountries]
  );

  const [country, setCountry] = useState(defaultCountry);
  const [states, setStates] = useState(() =>
    getStates(defaultCountry.code) || []
  );
  const [state, setState] = useState("");
  const [phone, setPhone] = useState("");

  // ui state
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState(false);

  // Update states when country changes
  useEffect(() => {
    try {
      const list = getStates(country.code) || [];
      setStates(list);
      setState("");
    } catch {
      setStates([]);
      setState("");
    }
  }, [country]);

  // build flag url from ISO code (lowercase)
  const flagUrl = `https://flagcdn.com/24x18/${country.code}.png`;

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await createUser({
        username,
        password,
        profile: {
          fullName,
          company,
          email: username, // store username also as email
          phone: `${country.dial_code}${phone}`,
          country: country.name,
          countryCode: country.code,
          state,
          dialCode: country.dial_code, // now supported
        },
      });

      // ✅ After signup, go to SignIn with a success message + prefill email
      nav("/signin", {
        state: {
          signupSuccess: true,
          email: username,
        },
      });
    } catch (err) {
      setError(err?.message || "Sign up failed");
    } finally {
      setLoading(false);
    }
  }

  async function onGoogleSuccess(resp) {
    setSocialLoading(true);
    setError("");

    try {
      const cred = resp?.credential;
      const payload = JSON.parse(
        atob(cred.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
      );

      if (typeof socialLogin === "function") {
        await socialLogin({
          provider: "google",
          token: cred,
          profile: payload,
        });
      } else {
        await createUser({
          username: payload.email,
          password: "google-oauth",
          profile: {
            fullName: payload.name,
            company: "",
          },
        });
      }

      // ✅ After Google signup, also go to SignIn with success message
      nav("/signin", {
        state: {
          signupSuccess: true,
          email: payload.email,
        },
      });
    } catch (err) {
      console.error("Google sign-up error", err);
      setError("Google sign-up failed.");
    } finally {
      setSocialLoading(false);
    }
  }

  function onGoogleError(err) {
    console.error(err);
    setError("Google not available.");
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center px-4"
      style={{
        // make sure this image exists in /public
        backgroundImage: 'url("/signup-bg.jpg")',
      }}
    >
      {/* light overlay so text is readable */}
      <div className="absolute inset-0 bg-white/40" />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-5xl grid lg:grid-cols-2 gap-10 items-center"
      >
        {/* LEFT SIDE TEXT */}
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
            Your invoicing is about to get a{" "}
            <span className="text-blue-600">whole lot easier</span>
          </h1>
          <p className="text-slate-600 text-sm leading-relaxed max-w-md">
            Create professional invoices, store customers, track payments and
            export print-ready PDFs in just a few clicks. Free to start, built
            for growing businesses like yours.
          </p>
        </div>

        {/* RIGHT: FORM CARD */}
        <div className="flex justify-center">
          <motion.div
            whileHover={{ scale: 1.01 }}
            transition={{ duration: 0.15 }}
            className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-7"
          >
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
              Create your free account
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              No credit card required • Your data stays secure
            </p>

            {error && (
              <div className="mb-3 rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={submit} className="space-y-3">
              {/* FULL NAME */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiUser />
                </span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-9 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              {/* COMPANY */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiHome />
                </span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-9 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Company name (optional)"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>

              {/* EMAIL / USERNAME */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiMail />
                </span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white px-9 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Email address"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              {/* PHONE (SEPARATE FIELD, ABOVE COUNTRY) */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-sm">
                  <FiPhone className="mr-1" />
                  {country.dial_code}
                </span>
                <input
                  className="w-full rounded-lg border border-slate-200 bg-white pl-20 pr-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/[^\d]/g, ""))
                  }
                />
              </div>

              {/* COUNTRY */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center gap-1 text-slate-400 text-xs">
                  <img
                    src={flagUrl}
                    alt={country.name}
                    className="w-5 h-3 rounded-sm border border-slate-200"
                  />
                </span>
                <select
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 py-2.5 text-xs sm:text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  value={country.code}
                  onChange={(e) => {
                    const c = allCountries.find(
                      (item) => item.code === e.target.value
                    );
                    if (c) setCountry(c);
                  }}
                >
                  {allCountries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.dial_code})
                    </option>
                  ))}
                </select>
              </div>

              {/* STATE */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiMapPin />
                </span>
                {states.length ? (
                  <select
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  >
                    <option value="">Select state / region</option>
                    {states.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="State / region"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  />
                )}
              </div>

              {/* PASSWORD */}
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 text-base">
                  <FiLock />
                </span>
                <input
                  type={showPass ? "text" : "password"}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-10 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Create a strong password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute inset-y-0 right-3 flex items-center text-xs text-slate-500"
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                className="mt-1 w-full rounded-lg bg-blue-600 text-white text-sm font-medium py-3 shadow-sm hover:bg-blue-700 focus:ring-2 focus:ring-blue-200 disabled:opacity-60 disabled:cursor-not-allowed transition"
                disabled={loading}
              >
                {loading ? "Creating account…" : "Create Free Account"}
              </button>
            </form>

            {/* DIVIDER */}
            <div className="flex items-center gap-3 my-4">
              <hr className="flex-1 border-slate-200" />
              <span className="text-xs text-slate-400">or sign in using</span>
              <hr className="flex-1 border-slate-200" />
            </div>

            {/* GOOGLE */}
            <GoogleAuth onSuccess={onGoogleSuccess} onError={onGoogleError} />
            {socialLoading && (
              <div className="text-xs text-slate-500 mt-2 text-center">
                Processing Google sign-in…
              </div>
            )}

            <p className="mt-4 text-xs text-center text-slate-500">
              Already have an account?{" "}
              <Link
                to="/signin"
                className="text-blue-600 font-medium underline"
              >
                Sign in
              </Link>
            </p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
