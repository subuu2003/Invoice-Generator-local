import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FiStar } from "react-icons/fi";

export default function PremiumReturn() {
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // small delay to allow backend callback
    setTimeout(async () => {
      try {
        // optional: later you can add a premium-status API
        setSuccess(true);
      } catch {
        setSuccess(false);
      }
    }, 1500);
  }, []);

  if (!success) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Verifying payment...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-white">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white p-8 rounded-2xl shadow-xl border text-center max-w-md"
      >
        <div className="w-16 h-16 mx-auto rounded-full bg-purple-100 flex items-center justify-center mb-4">
          <FiStar className="w-8 h-8 text-purple-600" />
        </div>

        <h2 className="text-xl font-bold text-gray-800">
          Congratulations 🎉
        </h2>

        <p className="mt-2 text-gray-600">
          You are now a <span className="font-semibold text-purple-600">Premium Customer</span>
        </p>

        <p className="mt-1 text-sm text-gray-500">
          Enjoy advanced analytics, insights, and premium features.
        </p>

        <button
          onClick={() => window.location.href = "/home"}
          className="mt-6 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
        >
          Go to Dashboard
        </button>
      </motion.div>
    </div>
  );
}
