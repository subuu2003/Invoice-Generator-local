export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: { extend: {} },
  plugins: [],
};

module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      keyframes: {
        colorCycle: {
          "0%": { borderColor: "rgb(59,130,246)" },     // blue
          "25%": { borderColor: "rgb(234,179,8)" },     // yellow
          "50%": { borderColor: "rgb(239,68,68)" },     // red
          "75%": { borderColor: "rgb(34,197,94)" },     // green
          "100%": { borderColor: "rgb(59,130,246)" },   // back to blue
        },
      },
      animation: {
        colorCycle: "colorCycle 2s linear infinite",
      },
    },
  },
  plugins: [],
};
