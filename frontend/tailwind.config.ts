import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FAF8F5",
          100: "#F5F2EB",
          200: "#EAE5D9",
          300: "#DDD6C7",
          400: "#C8BEAB",
        },
        paper: "#FFFFFF",
        ink: {
          900: "#1C1917",
          800: "#292524",
          700: "#44403C",
          600: "#57534E",
          500: "#78716C",
          400: "#A8A29E",
        },
        bronze: {
          DEFAULT: "#8C7355",
          light: "#A48A6C",
          dark: "#6E583F",
          50: "#FDFBF7",
          100: "#F7F3EB",
          200: "#EDE4D4",
        },
        racing: {
          green: "#1E3A2F",
          emerald: "#166534",
          light: "#E8F5EE",
        },
        vintage: {
          amber: "#B45309",
          lightAmber: "#FEF3C7",
          burgundy: "#991B1B",
          lightBurgundy: "#FEE2E2",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Playfair Display", "Georgia", "serif"],
        body: ["var(--font-body)", "Inter", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "Playfair Display", "Georgia", "serif"],
      },
      boxShadow: {
        luxury: "0 4px 20px -2px rgba(28, 25, 23, 0.05), 0 2px 6px -1px rgba(28, 25, 23, 0.02)",
        "luxury-lg": "0 10px 30px -4px rgba(28, 25, 23, 0.08), 0 4px 12px -2px rgba(28, 25, 23, 0.03)",
        "luxury-hover": "0 12px 36px -4px rgba(140, 115, 85, 0.12), 0 4px 12px -2px rgba(28, 25, 23, 0.04)",
      },
    },
  },
  plugins: [],
};
export default config;
