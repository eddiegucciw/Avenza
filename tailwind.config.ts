import type { Config } from "tailwindcss";
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#171717",
        ivory: "#F4F0E8",
        champagne: "#B99A62",
        stone: "#777777"
      },
      fontFamily: {
        display: ['"Fraunces"', '"Playfair Display"', "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"]
      },
      maxWidth: { container: "1440px" }
    }
  },
  plugins: []
} satisfies Config;