  // src/Login.jsx
  import React, { useState } from "react";
  import api from "./lib/api"; // default export

  export default function Login({ onLoggedIn }) {
    const [mode, setMode] = useState("signin");
    const [err, setErr] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");

    // signup fields (optional)
    const [fullName, setFullName] = useState("");
    const [company, setCompany]   = useState("");
    const [email, setEmail]       = useState("");

    async function handleSubmit(e) {
      e.preventDefault();
      setErr("");
      try {
        if (mode === "signup") {
          // try register, ignore 400 (user may already exist)
          await api.post("/api/register/", {
            username, password,
            profile: { fullName, company, email }
          }).catch(()=>{});
        }

        const res = await api.post("/api/token/", { username, password });
        const { access, refresh } = res.data || {};
        if (!access) throw new Error("No access token returned");

        localStorage.setItem("auth:token", access);
        if (refresh) localStorage.setItem("auth:refresh", refresh);
        localStorage.setItem("auth:currentUser", JSON.stringify({ username }));

        onLoggedIn && onLoggedIn({ username });
      } catch (e) {
        console.error("Login error:", e);
        setErr(e.response?.data?.detail || e.message || "Login failed");
      }
    }

    return (
      <div className="min-h-screen flex items-center justify-center">
        <form className="card p-4" onSubmit={handleSubmit}>
          <h2 className="mb-3">{mode === "signin" ? "Sign in" : "Create account"}</h2>
          {err && <div className="text-red-600 mb-2">{err}</div>}
          <input className="input mb-2" placeholder="Username" value={username} onChange={e=>setUsername(e.target.value)} />
          <input className="input mb-2" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
          {mode === "signup" && (
            <>
              <input className="input mb-2" placeholder="Full name" value={fullName} onChange={e=>setFullName(e.target.value)} />
              <input className="input mb-2" placeholder="Company" value={company} onChange={e=>setCompany(e.target.value)} />
              <input className="input mb-2" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
            </>
          )}
          <div className="flex gap-2">
            <button className="btn btn-primary" type="submit">{mode === "signin" ? "Sign in" : "Create"}</button>
            <button type="button" className="btn" onClick={()=>setMode(m=>m==="signin"?"signup":"signin")}>
              {mode === "signin" ? "Create account" : "Back to sign in"}
            </button>
          </div>
        </form>
      </div>
    );
  }
