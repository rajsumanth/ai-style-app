import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#1f1b16",
        sand: "#f5efe5",
        clay: "#d4b79b",
        olive: "#8c8d6e",
        rust: "#a65c3b",
        teal: "#3f6f73"
      },
      boxShadow: {
        poster: "0 24px 80px rgba(31, 27, 22, 0.12)"
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
