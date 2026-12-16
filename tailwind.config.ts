import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Thème clair repris du front « PayGame - Front ».
      colors: {
        bg: "#ffffff",
        panel: "#ffffff",
        raised: "#f4f5f8",
        line: "#e3e5ec",
        edge: "#c3c7d4",
        ink: "#0a0c14",
        dim: "#5a6072",
        accent: "#e5146f",
        "accent-hover": "#c40d5d",
        soft: "#fdeaf3",
        amber: "#8f5300",
        ok: "#13703f",
        bad: "#b3261e",
      },
      borderRadius: { md: "10px", lg: "18px", xl: "28px" },
      fontFamily: {
        heading: ["var(--font-sans)", "system-ui", "sans-serif"],
        body: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
};

export default config;
