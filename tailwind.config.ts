import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#dbe6ff",
          200: "#bfd3ff",
          300: "#93b4ff",
          400: "#608bff",
          500: "#3b63ff",
          600: "#2543f0",
          700: "#1e34d6",
          800: "#1d2faa",
          900: "#1e2e85",
        },
      },
      boxShadow: {
        soft: "0 1px 2px rgba(16,24,40,.04), 0 1px 3px rgba(16,24,40,.06)",
        card: "0 1px 2px rgba(16,24,40,.04), 0 4px 12px rgba(16,24,40,.04)",
        lift: "0 4px 24px rgba(37,67,240,.08), 0 1px 2px rgba(16,24,40,.04)",
      },
    },
  },
  plugins: [],
};
export default config;
