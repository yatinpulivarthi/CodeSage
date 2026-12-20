import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-inter)", "ui-sans-serif", "system-ui"] },
      boxShadow: { glow: "0 0 40px rgba(99, 102, 241, .12)" },
    },
  },
  plugins: [],
};

export default config;
