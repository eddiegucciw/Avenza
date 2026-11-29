
const MARK = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF0B5"/>
      <stop offset=".38" stop-color="#E8BD55"/>
      <stop offset=".72" stop-color="#C58B23"/>
      <stop offset="1" stop-color="#FFD36A"/>
    </linearGradient>
    <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <circle cx="128" cy="128" r="116"
    fill="#0B0B0D" stroke="#8C6828" stroke-width="3"/>
  <circle cx="128" cy="128" r="103"
    fill="none" stroke="#D9A943" stroke-opacity=".28"/>

  <g filter="url(#glow)">
    <path d="M52 194 L112 62 Q128 28 144 62 L204 194 H169 L128 105 L87 194 Z"
      fill="url(#gold)"/>
    <path d="M95 158 H161 L178 194 H78 Z" fill="#0B0B0D"/>
    <path d="M128 137 L146 172 H110 Z" fill="#FFC957"/>
  </g>
</svg>
`);

const BRAND = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 260">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF0B5"/>
      <stop offset=".38" stop-color="#E8BD55"/>
      <stop offset=".72" stop-color="#C58B23"/>
      <stop offset="1" stop-color="#FFD36A"/>
    </linearGradient>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <g transform="translate(10 10) scale(.92)">
    <circle cx="128" cy="128" r="116"
      fill="#0B0B0D" stroke="#8C6828" stroke-width="3"/>
    <circle cx="128" cy="128" r="103"
      fill="none" stroke="#D9A943" stroke-opacity=".28"/>
    <g filter="url(#glow)">
      <path d="M52 194 L112 62 Q128 28 144 62 L204 194 H169 L128 105 L87 194 Z"
        fill="url(#gold)"/>
      <path d="M95 158 H161 L178 194 H78 Z" fill="#0B0B0D"/>
      <path d="M128 137 L146 172 H110 Z" fill="#FFC957"/>
    </g>
  </g>

  <text x="275" y="143"
    font-family="Arial, sans-serif"
    font-size="104"
    font-weight="700"
    letter-spacing="17"
    fill="url(#gold)">AVENZA</text>

  <text x="282" y="190"
    font-family="Arial, sans-serif"
    font-size="22"
    font-weight="600"
    letter-spacing="11"
    fill="#B8872C">FASHION · STYLE · YOU</text>
</svg>
`);

export const LOGO = "built-in AVENZA gold logo";

export async function logoPieces() {
  return {
    mark: MARK,
    brand: BRAND
  };
}
