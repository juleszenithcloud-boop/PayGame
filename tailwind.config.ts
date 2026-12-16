import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0e1013",
        panel: "#14171b",
        raised: "#1b1f25",
        line: "#252a31",
        edge: "#353c46",
        ink: "#e8eaed",
        dim: "#9aa3af",
        accent: "#4d7cff",
        solid: "#1d4ed8",
        amber: "#d97706",
        plum: "#2a1e36",
        ok: "#34a873",
        bad: "#e5645a",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
};

export default config;
