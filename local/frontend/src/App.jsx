// src/App.jsx
import React, { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
  Outlet,
} from "react-router-dom";

import Landing from "./pages/Landing";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import Home from "./pages/Home";
import Customers from "./pages/Customers";
import Invoice from "./pages/Invoice";
import Profile from "./pages/Profile";
import History from "./pages/History";
import RecordPaymentPage from "./pages/RecordPayment"; // imported as RecordPaymentPage



import { AnimatePresence } from "framer-motion";
import Loading from "./components/Loading";
import { isAuthenticated, logoutLocal } from "./lib/auth";
import PremiumReturn from "./pages/PremiumReturn";


function ProtectedRoute() {
  const authed = isAuthenticated();

  if (!authed) {
    logoutLocal();
    return <Navigate to="/signin" replace />;
  }

  return <Outlet />;
}

function AnimatedRoutes() {
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 400);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <>
      {loading && <Loading />}

      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          
          

          {/* Protected */}
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<Home />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/invoice" element={<Invoice />} />

            {/* Use the correct imported component name */}
            <Route path="/record-payment/:invoiceId" element={<RecordPaymentPage />} />

            {/* 🔹 Edit mode */}
            <Route path="/invoice/:id" element={<Invoice />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/history" element={<History />} />
            
            {/* Premium Invoice Builder Routes */}
            <Route path="/premium/return" element={<PremiumReturn />} />
          
            



            {/* Record Payment (full page) — duplicate route kept if you need both paths */}
            <Route
              path="/invoice/:invoiceId/payment"
              element={<RecordPaymentPage />}
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Landing />} />
        </Routes>
      </AnimatePresence>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AnimatedRoutes />
    </BrowserRouter>
  );
}
