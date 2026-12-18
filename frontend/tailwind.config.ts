import type { Config } from "tailwindcss";

/**
 * Sistem desain SIFITE.
 * - navy   : identitas akademik FITE IT Del (sidebar, heading, teks utama)
 * - accent : biru-cyan tegas untuk aksi utama & indikator aktif
 * - canvas : latar off-white agar nyaman dibaca lama
 */
const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8FAFC",
        navy: {
          DEFAULT: "#0F294A",
          50: "#EEF3FA",
          100: "#D9E3F2",
          200: "#B3C6E3",
          300: "#7F9DCB",
          400: "#4C72AE",
          500: "#2C5391",
          600: "#1E3A8A",
          700: "#173069",
          800: "#122752",
          900: "#0F294A",
          950: "#091A31",
        },
        accent: {
          DEFAULT: "#0284C7",
          50: "#F0F9FF",
          100: "#E0F2FE",
          200: "#BAE6FD",
          300: "#7DD3FC",
          400: "#38BDF8",
          500: "#0EA5E9",
          600: "#0284C7",
          700: "#0369A1",
          800: "#075985",
          900: "#0C4A6E",
        },
        // alias lama agar kelas primary-* yang tersisa tetap selaras dengan aksen baru
        primary: {
          50: "#F0F9FF",
          100: "#E0F2FE",
          200: "#BAE6FD",
          300: "#7DD3FC",
          400: "#38BDF8",
          500: "#0EA5E9",
          600: "#0284C7",
          700: "#0369A1",
          800: "#075985",
          900: "#0C4A6E",
          950: "#082F49",
        },
      },
      // Skala huruf sedikit lebih besar dari bawaan Tailwind agar nyaman dibaca di laptop maupun HP.
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.15rem" }], // 13px
        sm: ["0.9375rem", { lineHeight: "1.4rem" }], // 15px
        base: ["1rem", { lineHeight: "1.6rem" }], // 16px
        lg: ["1.125rem", { lineHeight: "1.7rem" }],
        xl: ["1.3125rem", { lineHeight: "1.8rem" }],
        "2xl": ["1.625rem", { lineHeight: "2.1rem" }],
        "3xl": ["2rem", { lineHeight: "2.4rem" }],
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        heading: ["var(--font-jakarta)", "var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "sheet-up": {
          from: { opacity: "0", transform: "translateY(24px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "overlay-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "pop-in": {
          from: { opacity: "0", transform: "scale(0.97) translateY(4px)" },
          to: { opacity: "1", transform: "scale(1) translateY(0)" },
        },
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animation: {
        shimmer: "shimmer 1.4s infinite",
        "fade-in": "fade-in 240ms cubic-bezier(0.22, 1, 0.36, 1)",
        "sheet-up": "sheet-up 280ms cubic-bezier(0.22, 1, 0.36, 1)",
        "overlay-in": "overlay-in 200ms ease-out",
        "pop-in": "pop-in 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
