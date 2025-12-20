// src/pages/Landing.jsx
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useScroll, useTransform, useInView } from "framer-motion";

/* ---------- Enhanced animation helpers ---------- */
const container = { 
  animate: { 
    transition: { 
      staggerChildren: 0.08,
      delayChildren: 0.1
    } 
  } 
};

const fadeInUp = {
  initial: { 
    opacity: 0, 
    y: 40,
    scale: 0.98
  },
  animate: { 
    opacity: 1, 
    y: 0,
    scale: 1,
    transition: { 
      duration: 0.8, 
      ease: [0.25, 0.46, 0.45, 0.94] 
    } 
  }
};

const fadeInLeft = {
  initial: { 
    opacity: 0, 
    x: -60,
    filter: "blur(4px)"
  },
  animate: { 
    opacity: 1, 
    x: 0,
    filter: "blur(0px)",
    transition: { 
      duration: 0.9, 
      ease: [0.25, 0.46, 0.45, 0.94] 
    } 
  }
};

const fadeInRight = {
  initial: { 
    opacity: 0, 
    x: 60,
    filter: "blur(4px)"
  },
  animate: { 
    opacity: 1, 
    x: 0,
    filter: "blur(0px)",
    transition: { 
      duration: 0.9, 
      ease: [0.25, 0.46, 0.45, 0.94] 
    } 
  }
};

const scaleIn = {
  initial: { 
    opacity: 0, 
    scale: 0.85,
    rotateX: 10 
  },
  animate: { 
    opacity: 1, 
    scale: 1,
    rotateX: 0,
    transition: { 
      duration: 1.2,
      ease: [0.25, 0.46, 0.45, 0.94] 
    } 
  }
};

const subtleFloat = { 
  animate: { 
    y: [0, -15, 0],
    rotate: [0, 1, -1, 0],
    transition: { 
      duration: 8, 
      repeat: Infinity, 
      ease: "easeInOut" 
    } 
  } 
};

const gentlePulse = { 
  animate: { 
    scale: [1, 1.03, 1],
    opacity: [0.3, 0.6, 0.3],
    transition: { 
      duration: 4, 
      repeat: Infinity, 
      ease: "easeInOut" 
    } 
  } 
};

const shimmerAnimation = {
  animate: {
    backgroundPosition: ['0% 0%', '100% 100%'],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "linear"
    }
  }
};

/* ---------- Enhanced Feature Card Component ---------- */
const FeatureCard = ({ icon, title, description, delay = 0, index }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <motion.div
      ref={ref}
      className="group relative bg-white/80 backdrop-blur-lg border border-slate-200/60 rounded-3xl p-8 hover:shadow-2xl transition-all duration-500 hover:border-sky-300/80 overflow-hidden"
      initial="initial"
      animate={isInView ? "animate" : "initial"}
      variants={scaleIn}
      transition={{ duration: 0.7, delay }}
      whileHover={{ 
        y: -8,
        scale: 1.02,
        transition: { duration: 0.3 }
      }}
    >
      {/* Animated background gradient */}
      <motion.div 
        className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-sky-100/30 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        initial={false}
      />
      
      {/* Shimmer effect on hover */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -skew-x-12 transform scale-150 opacity-0 group-hover:opacity-100"
        variants={shimmerAnimation}
        animate="animate"
      />
      
      <div className="relative z-10">
        <motion.div 
          className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white mb-6 group-hover:scale-110 group-hover:rotate-3 transition-all duration-500 shadow-lg"
          whileHover={{ 
            scale: 1.15,
            rotate: 5,
            transition: { duration: 0.3 }
          }}
        >
          <span className="text-xl">{icon}</span>
        </motion.div>
        
        <motion.h3 
          className="font-bold text-slate-900 mb-3 text-lg"
          whileHover={{ color: "#0369a1" }}
          transition={{ duration: 0.2 }}
        >
          {title}
        </motion.h3>
        
        <motion.p 
          className="text-slate-600 text-sm leading-relaxed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 0.3 }}
        >
          {description}
        </motion.p>
      </div>
    </motion.div>
  );
};

/* ---------- Enhanced Testimonial Card ---------- */
const TestimonialCard = ({ name, role, content, avatar, index }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-30px" });

  return (
    <motion.div
      ref={ref}
      className="group relative bg-white border border-slate-200/80 rounded-3xl p-8 shadow-sm hover:shadow-2xl transition-all duration-500 overflow-hidden"
      initial={{ opacity: 0, y: 40, scale: 0.95 }}
      animate={isInView ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 40, scale: 0.95 }}
      transition={{ duration: 0.7, delay: index * 0.2 }}
      whileHover={{ 
        y: -6,
        transition: { duration: 0.3 }
      }}
    >
      {/* Background gradient on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 to-blue-50 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <div className="relative z-10">
        <motion.div 
          className="flex items-center gap-4 mb-6"
          whileHover={{ x: 5 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div 
            className="w-12 h-12 rounded-full bg-gradient-to-br from-sky-400 to-blue-500 flex items-center justify-center text-white font-bold text-lg shadow-lg"
            whileHover={{ scale: 1.1 }}
            transition={{ duration: 0.2 }}
          >
            {avatar}
          </motion.div>
          <div>
            <div className="font-bold text-slate-900">{name}</div>
            <div className="text-slate-500 text-sm">{role}</div>
          </div>
        </motion.div>
        
        <motion.p 
          className="text-slate-600 text-sm leading-relaxed relative"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          <motion.span
            className="absolute -left-4 top-0 text-4xl text-sky-200 font-serif"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            "
          </motion.span>
          {content}
        </motion.p>
      </div>
    </motion.div>
  );
};

/* ---------- Enhanced Sticky CTA ---------- */
function StickyCTA() {
  const [visible, setVisible] = useState(false);
  const [lastY, setLastY] = useState(0);

  useEffect(() => {
    function onScroll() {
      const y = window.scrollY || window.pageYOffset;
      if (y > 400 && y > lastY - 10) setVisible(true);
      else if (y < 200) setVisible(false);
      setLastY(y);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [lastY]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-4xl px-6 no-print"
          initial={{ opacity: 0, y: 80, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 60, scale: 0.95 }}
          transition={{ 
            type: "spring", 
            stiffness: 400, 
            damping: 30 
          }}
          style={{ zIndex: 80 }}
        >
          <motion.div 
            className="bg-white/95 backdrop-blur-xl border border-slate-200/80 rounded-2xl shadow-2xl p-4"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 400 }}
          >
            <div className="flex items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <motion.img 
                  src="/logo.png" 
                  className="h-10 w-10 rounded-xl object-contain shadow-lg"
                  alt="logo"
                  whileHover={{ rotate: 5, scale: 1.1 }}
                  transition={{ duration: 0.2 }}
                />
                <div>
                  <div className="text-sm font-bold text-slate-900">Di Invoice - Free Forever</div>
                  <div className="text-xs text-slate-500">Professional invoices in minutes</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Link to="/signin" className="btn border border-slate-300 px-5 py-2.5 rounded-xl hover:bg-slate-50 transition-colors font-medium">
                    Sign In
                  </Link>
                </motion.div>
                <motion.div 
                  whileHover={{ scale: 1.05 }} 
                  whileTap={{ scale: 0.95 }}
                >
                  <Link to="/signup" className="btn btn-primary px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl font-medium text-white">
                    Get started free
                  </Link>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Animated Counter Component ---------- */
const AnimatedCounter = ({ value, suffix = "", duration = 2000 }) => {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (isInView) {
      let start = 0;
      const increment = value / (duration / 16);
      const timer = setInterval(() => {
        start += increment;
        if (start >= value) {
          setCount(value);
          clearInterval(timer);
        } else {
          setCount(Math.floor(start));
        }
      }, 16);
    }
  }, [value, duration, isInView]);

  return (
    <span ref={ref} className="inline-block">
      {count.toLocaleString()}{suffix}
    </span>
  );
};

/* ---------- Enhanced Landing page ---------- */
export default function Landing() {
  const { scrollYProgress } = useScroll();
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.1]);
  const opacity = useTransform(scrollYProgress, [0, 0.3], [1, 0]);

  const features = [
    {
      icon: "📊",
      title: "Live Calculations",
      description: "Automatic tax calculations, discounts, and totals update in real-time as you type."
    },
    {
      icon: "🎨",
      title: "Professional Templates",
      description: "Multiple beautiful invoice templates that work perfectly on A4 paper for printing."
    },
    {
      icon: "🔒",
      title: "Data Privacy",
      description: "Your invoices and customer data are stored securely and never shared with third parties."
    },
    {
      icon: "⚡",
      title: "Fast & Easy",
      description: "Create professional invoices in under 2 minutes with our intuitive interface."
    },
    {
      icon: "💾",
      title: "Export & Save",
      description: "Download as PDF, print directly, or save drafts to complete later."
    },
    {
      icon: "📱",
      title: "Mobile Friendly",
      description: "Works perfectly on all devices - desktop, tablet, and mobile phones."
    }
  ];

  const testimonials = [
    {
      name: "Priya Sharma",
      role: "Freelance Designer",
      avatar: "PS",
      content: "This saved me so much time! I used to spend hours formatting invoices in Word. Now it takes 2 minutes and looks professional."
    },
    {
      name: "Raj Patel",
      role: "Small Business Owner",
      avatar: "RP",
      content: "The GST calculations are accurate and the PDF export is perfect for my accounting needs. Highly recommended!"
    },
    {
      name: "Anita Verma",
      role: "Consultant",
      avatar: "AV",
      content: "Beautiful invoices that impress my clients. The customer management feature helps me keep track of all billing history."
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50/30 text-slate-900 overflow-x-hidden">
      {/* Enhanced Navigation with scroll effects */}
      <motion.nav 
        className="w-full border-b bg-white/90 backdrop-blur-xl sticky top-0 z-50 transition-all duration-500"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <motion.div 
              className="flex items-center gap-3"
              whileHover={{ scale: 1.02 }}
              transition={{ duration: 0.2 }}
            >
              <Link to="/" className="flex items-center gap-3 group">
                <motion.img 
                  src="/logo.png" 
                  className="h-10 w-10 rounded-xl object-contain group-hover:scale-110 transition-transform duration-300 shadow-lg" 
                  alt="logo" 
                  whileHover={{ rotate: 5 }}
                  transition={{ duration: 0.2 }}
                />
                <motion.div 
                 className="text-2xl font-bold text-[#1d469f]"
                  whileHover={{ scale: 1.05 }}
                  transition={{ duration: 0.2 }}
                >
                  Invoice
                </motion.div>
              </Link>
            </motion.div>

            <div className="flex items-center gap-4">
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link to="/signin" className="btn px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 transition-colors font-medium">
                  Sign In
                </Link>
              </motion.div>
              <motion.div 
                whileHover={{ scale: 1.05 }} 
                whileTap={{ scale: 0.95 }}
              >
                <Link to="/signup" className="btn btn-primary px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl font-medium text-white">
                  Get Started
                </Link>
              </motion.div>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Enhanced Hero Section with parallax */}
      <header className="relative overflow-hidden">
        {/* Animated background elements */}
        <motion.div 
          className="pointer-events-none absolute -left-24 -top-24 w-80 h-80 rounded-full bg-sky-200/40 blur-3xl" 
          {...subtleFloat} 
        />
        <motion.div 
          className="pointer-events-none absolute -right-32 -bottom-28 w-96 h-96 rounded-full bg-cyan-100/30 blur-3xl" 
          {...subtleFloat}
          transition={{ delay: 0.5 }}
        />
        <motion.div 
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-blue-100/20 blur-3xl" 
          {...gentlePulse} 
        />

        {/* Floating particles */}
        <motion.div
          className="absolute top-1/4 left-1/4 w-3 h-3 bg-sky-300/50 rounded-full"
          animate={{
            y: [0, -30, 0],
            x: [0, 20, 0],
            scale: [1, 1.5, 1],
            opacity: [0.7, 1, 0.7],
          }}
          transition={{
            duration: 6,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 0.2
          }}
        />
        <motion.div
          className="absolute top-1/3 right-1/3 w-2 h-2 bg-blue-300/40 rounded-full"
          animate={{
            y: [0, -40, 0],
            x: [0, -15, 0],
            scale: [1, 1.8, 1],
            opacity: [0.5, 0.9, 0.5],
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1
          }}
        />

        <div className="max-w-7xl mx-auto px-6 py-24 lg:py-32 relative z-10">
          <div className="grid lg:grid-cols-2 gap-20 items-center">
            {/* Left column */}
            <motion.div 
              initial="initial" 
              animate="animate" 
              variants={container}
              className="relative"
            >
              <motion.div 
                variants={fadeInUp} 
                className="inline-flex items-center gap-2 bg-white/70 backdrop-blur-sm border border-slate-200/60 rounded-full px-4 py-2 text-sm text-slate-600 mb-8 overflow-hidden"
              >
                <motion.span
                  animate={{ 
                    scale: [1, 1.2, 1],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="text-sky-500"
                >
                  ✨
                </motion.span>
                Trusted by 3,200+ businesses worldwide
              </motion.div>

              <motion.h1 
                className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-tight text-slate-900 mb-8"
                variants={fadeInUp}
              >
                Professional{" "}
                <motion.span 
  className="bg-gradient-to-r from-[#1d469f] to-[#16377f] bg-clip-text text-transparent"

>
  Invoices
</motion.span>
{" "}
                Made Simple.
              </motion.h1>

              <motion.p 
                className="mt-6 text-xl text-slate-600 max-w-xl leading-relaxed mb-10" 
                variants={fadeInUp}
              >
                Create beautiful, professional invoices in seconds. Completely free, with automatic tax calculations, PDF export, and secure data storage.
              </motion.p>

              <motion.div 
                className="mt-8 flex flex-col sm:flex-row gap-5" 
                variants={fadeInUp}
              >
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Link to="/signup" className="btn btn-primary px-10 py-5 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 transition-all shadow-2xl hover:shadow-3xl text-lg font-semibold text-white text-center inline-flex items-center gap-3">
                    <span>Start Creating Free Invoices</span>
                    <motion.span
                      animate={{ x: [0, 5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      →
                    </motion.span>
                  </Link>
                </motion.div>
              </motion.div>

              {/* Enhanced Stats */}
              <motion.div 
                className="mt-16 flex gap-12" 
                variants={fadeInUp}
              >
                {[
                  { value: 12500, label: "Invoices Created", suffix: "+" },
                  { value: 3200, label: "Active Users", suffix: "+" },
                  { value: 100, label: "Free Forever", suffix: "%" }
                ].map((stat, index) => (
                  <motion.div 
                    key={index}
                    className="text-center"
                    whileHover={{ scale: 1.05 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="text-3xl font-bold text-slate-900 mb-1">
                      <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                    </div>
                    <div className="text-slate-500 text-sm font-medium">{stat.label}</div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            {/* Right column - Enhanced invoice preview */}
            <motion.div 
              className="relative"
              initial={{ opacity: 0, x: 100, rotateY: 10 }}
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            >
              <div className="relative">
                {/* Main invoice card */}
                <motion.div 
                  className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 p-8 transform rotate-1 relative overflow-hidden"
                  whileHover={{ 
                    scale: 1.03, 
                    rotate: 0,
                    transition: { type: "spring", stiffness: 300, damping: 20 }
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 25 }}
                >
                  {/* Background pattern */}
                  <div className="absolute inset-0 opacity-5">
                    <div className="absolute inset-0 bg-gradient-to-br from-sky-500 to-blue-600" />
                  </div>
                  
                  {/* Invoice header */}
                  <div className="flex items-center justify-between mb-8 relative z-10">
                    <motion.div 
                      className="flex items-center gap-4"
                      whileHover={{ x: 5 }}
                    >
                      <motion.div 
                        className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-lg"
                        whileHover={{ scale: 1.1, rotate: 5 }}
                      >
                        <span className="text-white font-bold text-xl">D</span>
                      </motion.div>
                      <div>
                        <div className="font-bold text-slate-900 text-lg">Your Business</div>
                        <div className="text-xs text-slate-500">GSTIN: 07AABC9600R1Z1</div>
                      </div>
                    </motion.div>
                    <motion.div 
                      className="text-right"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="font-bold text-slate-900 text-xl">INVOICE</div>
                      <div className="text-xs text-slate-500">#INV-2024-001</div>
                    </motion.div>
                  </div>

                  {/* Invoice content */}
                  <div className="space-y-6 relative z-10">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-slate-500">Bill To:</div>
                        <div className="font-semibold">Client Company</div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-500">Date:</div>
                        <div className="font-semibold">Dec 12, 2024</div>
                      </div>
                    </div>

                    {/* Items table */}
                    <motion.div 
                      className="border rounded-xl overflow-hidden bg-white/80 backdrop-blur-sm"
                      whileHover={{ scale: 1.01 }}
                    >
                      <div className="grid grid-cols-12 gap-2 bg-slate-50/80 p-4 text-xs font-semibold text-slate-600">
                        <div className="col-span-6">Item</div>
                        <div className="col-span-2 text-right">Qty</div>
                        <div className="col-span-2 text-right">Rate</div>
                        <div className="col-span-2 text-right">Amount</div>
                      </div>
                      <div className="p-4 space-y-3">
                        {[
                          { name: "Web Design Service", qty: 1, rate: "₹15,000", amount: "₹15,000" },
                          { name: "Domain & Hosting", qty: 1, rate: "₹2,500", amount: "₹2,500" }
                        ].map((item, index) => (
                          <motion.div 
                            key={index}
                            className="grid grid-cols-12 gap-2 text-sm"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 1.5 + index * 0.2 }}
                          >
                            <div className="col-span-6">{item.name}</div>
                            <div className="col-span-2 text-right">{item.qty}</div>
                            <div className="col-span-2 text-right">{item.rate}</div>
                            <div className="col-span-2 text-right font-semibold">{item.amount}</div>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>

                    {/* Total */}
                    <motion.div 
                      className="border-t pt-6"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 2 }}
                    >
                      <div className="flex justify-between items-center">
                        <div className="text-slate-600 font-medium">Total Amount</div>
                        <motion.div 
                          className="text-3xl font-bold text-slate-900"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ delay: 2.2, type: "spring" }}
                        >
                          ₹17,500
                        </motion.div>
                      </div>
                    </motion.div>
                  </div>
                </motion.div>

                {/* Enhanced Floating elements */}
                <motion.div 
                  className="absolute -top-6 -right-6 bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xl"
                  {...subtleFloat}
                  whileHover={{ scale: 1.1, rotate: 5 }}
                >
                  <div className="flex items-center gap-3">
                    <motion.div 
                      className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center text-white shadow-lg"
                      whileHover={{ scale: 1.2 }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </motion.div>
                    <div className="text-sm font-bold">GST Ready</div>
                  </div>
                </motion.div>

                <motion.div 
                  className="absolute -bottom-6 -left-6 bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-2xl"
                  {...subtleFloat}
                  transition={{ delay: 0.5 }}
                  whileHover={{ scale: 1.1, rotate: -5 }}
                >
                  <div className="flex items-center gap-3">
                    <motion.div 
                      className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white shadow-lg"
                      whileHover={{ scale: 1.2 }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </motion.div>
                    <div className="text-sm font-bold">Secure</div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
      </header>

      {/* Enhanced Features Section */}
      <section className="py-24 bg-white/50 backdrop-blur-sm relative overflow-hidden">
        {/* Background elements */}
        <motion.div
          className="absolute -left-48 top-1/4 w-96 h-96 bg-sky-100/30 rounded-full blur-3xl"
          {...gentlePulse}
        />
        
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <motion.div 
            className="text-center mb-20"
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true, margin: "-50px" }}
          >
            <motion.h2 
              className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              viewport={{ once: true }}
            >
              Everything You Need for{" "}
              <span className="bg-gradient-to-r from-sky-600 to-blue-700 bg-clip-text text-transparent">
                Professional Invoicing
              </span>
            </motion.h2>
            <motion.p 
              className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              viewport={{ once: true }}
            >
              Powerful features designed to save you time and make your business look professional
            </motion.p>
          </motion.div>

          <motion.div 
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
            variants={container}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: "-50px" }}
          >
            {features.map((feature, index) => (
              <FeatureCard
                key={index}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
                delay={index * 0.1}
                index={index}
              />
            ))}
          </motion.div>
        </div>
      </section>

      {/* Enhanced Testimonials Section */}
      <section className="py-24 bg-slate-50/80 backdrop-blur-sm relative overflow-hidden">
        <motion.div
          className="absolute -right-48 bottom-1/4 w-96 h-96 bg-blue-100/20 rounded-full blur-3xl"
          {...gentlePulse}
        />
        
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <motion.div 
            className="text-center mb-20"
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true, margin: "-50px" }}
          >
            <motion.h2 
              className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              viewport={{ once: true }}
            >
              Loved by Businesses & Freelancers
            </motion.h2>
            <motion.p 
              className="text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              viewport={{ once: true }}
            >
              Join thousands of professionals who trust Di Invoice for their billing needs
            </motion.p>
          </motion.div>

          <motion.div 
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-8"
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: "-50px" }}
          >
            {testimonials.map((testimonial, index) => (
              <TestimonialCard key={index} {...testimonial} index={index} />
            ))}
          </motion.div>
        </div>
      </section>

      {/* Enhanced Final CTA Section */}
      <section className="relative py-24 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white overflow-hidden">
        {/* Animated background */}
        <motion.div 
          className="absolute inset-0 bg-gradient-to-br from-sky-400/20 via-blue-500/20 to-indigo-600/20"
          animate={{
            backgroundPosition: ['0% 0%', '100% 100%'],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: "linear"
          }}
        />
        
        {/* Floating elements */}
        <motion.div
          className="absolute top-20 left-20 w-4 h-4 bg-white/30 rounded-full"
          animate={{
            y: [0, -40, 0],
            scale: [1, 1.5, 1],
            opacity: [0.3, 0.8, 0.3],
          }}
          transition={{
            duration: 6,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true, margin: "-50px" }}
          >
            <motion.h2 
              className="text-4xl sm:text-5xl font-bold mb-8"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              viewport={{ once: true }}
            >
              Ready to Create Professional Invoices?
            </motion.h2>
            <motion.p 
              className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto leading-relaxed"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              viewport={{ once: true }}
            >
              Join thousands of businesses and freelancers who use Di Invoice to save time and get paid faster.
            </motion.p>
            <motion.div 
              className="flex flex-col sm:flex-row gap-5 justify-center"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.6 }}
              viewport={{ once: true }}
            >
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link 
                  to="/signup" 
                  className="bg-white text-sky-600 px-10 py-5 rounded-2xl font-bold text-lg hover:bg-slate-100 transition-colors shadow-2xl hover:shadow-3xl inline-flex items-center gap-3"
                >
                  <span>Get Started Free</span>
                  <motion.span
                    animate={{ 
                      x: [0, 8, 0],
                    }}
                    transition={{
                      duration: 1.5,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                  >
                    🚀
                  </motion.span>
                </Link>
              </motion.div>
            </motion.div>
            <motion.p 
              className="mt-8 text-blue-100/90 text-base"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.8 }}
              viewport={{ once: true }}
            >
              No credit card required • Free forever • Setup in 2 minutes
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* Enhanced Footer */}
      <motion.footer 
        className="bg-slate-900 text-slate-300"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
        viewport={{ once: true }}
      >
        <div className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid md:grid-cols-4 gap-10">
            <motion.div 
              className="md:col-span-2"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
            >
              <div className="flex items-center gap-4 mb-6">
                <motion.img 
                  src="/logo.png" 
                  className="h-12 w-12 object-contain rounded-xl shadow-lg" 
                  alt="logo"
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  transition={{ duration: 0.2 }}
                />
                <div className="text-2xl font-bold text-white">Di Invoice</div>
              </div>
              <p className="text-slate-400 mb-6 max-w-md text-lg leading-relaxed">
                Free, professional invoice builder for businesses and freelancers. Create beautiful invoices, manage customers, and export perfect PDFs.
              </p>
              <div className="flex gap-4">
                {['𝕏', 'f', 'in'].map((icon, index) => (
                  <motion.div 
                    key={index}
                    className="w-10 h-10 bg-slate-700 rounded-xl flex items-center justify-center hover:bg-slate-600 transition-colors cursor-pointer shadow-lg"
                    whileHover={{ scale: 1.1, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <span className="text-sm font-medium">{icon}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* Add your footer links here when ready */}
          </div>

          <motion.div 
            className="border-t border-slate-700 mt-12 pt-8 text-center text-sm text-slate-400"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            viewport={{ once: true }}
          >
            <p>© {new Date().getFullYear()} Di Invoice. All rights reserved. Made with ❤️ for businesses worldwide.</p>
          </motion.div>
        </div>
      </motion.footer>

      {/* Enhanced Sticky CTA */}
      <StickyCTA />
    </div>
  );
}