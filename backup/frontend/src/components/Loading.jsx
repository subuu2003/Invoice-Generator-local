// src/components/Loading.jsx
import React from "react";

const Loading = () => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">

      <div className="relative h-14 w-14 flex items-center justify-center">

        {/* Rotating color loop ring */}
        <div className="absolute h-14 w-14 rounded-full border-4 border-transparent animate-spin 
          border-t-blue-500 
          animate-[spin_1s_linear_infinite,colorCycle_3s_linear_infinite]">
        </div>

        {/* Logo */}
        <img
          src="/logo.png"  // your public logo
          alt="Loading..."
          className="w-6 h-6 object-contain"
        />
      </div>

    </div>
  );
};

export default Loading;
