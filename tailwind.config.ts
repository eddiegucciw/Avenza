import type { Config } from "tailwindcss";

// AVENZA dark theme. The older colour names (ivory, obsidian, champagne, stone, white)
// are remapped so every existing screen picks up the new design automatically:
//   ivory    -> page background (near-black)
//   obsidian -> main text / thin borders (near-white)
//   white    -> raised surfaces (cards, inputs)
//   champagne/gold -> brand gold
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B0B0D",
        ivory: "#0B0B0D",
        obsidian: "#F5F5F7",
        white: "#17171B",
        surface: { DEFAULT: "#17171B", 2: "#222228", 3: "#2C2C33" },
        paper: "#FFFFFF",
        stone: "#A1A1AA",
        champagne: "#F5B52E",
        gold: { DEFAULT: "#F5B52E", light: "#FFCB52", dark: "#C98A12" },
        promo: { from: "#4A4FD8", to: "#1E2178" }
      },
      fontFamily: {
        display: ['"Poppins"', "system-ui", "sans-serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"]
      },
      maxWidth: { container: "1280px" },
      boxShadow: {
        card: "0 10px 30px -12px rgba(0,0,0,0.6)",
        gold: "0 8px 24px -8px rgba(245,181,46,0.55)"
      },
      backgroundImage: {
        "gold-gradient": "linear-gradient(135deg, #FFD36B 0%, #F5B52E 45%, #C98A12 100%)"
      }
    }
  },
  plugins: []
} satisfies Config;
