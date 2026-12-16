import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Thème clair repris du front « PayGame - Front ».
      colors: {
        bg: "#faf9f6",
        panel: "#ffffff",
        raised: "#f1eee8",
        line: "#e6e3dc",
        edge: "#d6d2c9",
        ink: "#141416",
        dim: "#52525b",
        accent: "rgb(var(--accent) / <alpha-value>)",
        "accent-hover": "color-mix(in srgb, rgb(var(--accent)) 85%, black)",
        soft: "color-mix(in srgb, rgb(var(--accent)) 10%, white)",
        amber: "#8f5300",
        ok: "#13703f",
        bad: "#b3261e",
      },
      borderRadius: { md: "12px", lg: "16px", xl: "24px" },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
};

export default config;
