// Head-and-shoulders portraits of working adults (hard hat, cook, security guard) for the header.
// UI only: never used on the resume.
const SH = "M0 60V52Q2 44 14 42L25 40Q30 46 35 40L46 42Q58 44 60 52V60Z";

function Head({ sk }: { sk: string }) {
  return (
    <>
      <rect x="25.5" y="33" width="9" height="12" fill={sk} />
      <ellipse cx="21.6" cy="25" rx="1.7" ry="3.2" fill={sk} />
      <ellipse cx="38.4" cy="25" rx="1.7" ry="3.2" fill={sk} />
      <path d="M22 24Q22 13 30 13Q38 13 38 24Q38 32.5 33.5 36Q30 38.5 26.5 36Q22 32.5 22 24Z" fill={sk} />
    </>
  );
}

function Frame({ x, i, bg, children }: { x: number; i: number; bg: string; children: React.ReactNode }) {
  return (
    <g transform={`translate(${x},0)`} clipPath={`url(#bc${i})`}>
      <clipPath id={`bc${i}`}>
        <rect width="60" height="60" rx="8" />
      </clipPath>
      <rect width="60" height="60" fill={bg} />
      {children}
    </g>
  );
}

export function Portraits({ label }: { label: string }) {
  return (
    <svg width="100%" viewBox="0 0 184 60" role="img" aria-label={label}>
      <Frame x={0} i={0} bg="#D3E2EE">
        <path d={SH} fill="#2F6DB5" />
        <path d="M22 44.5L30 53L38 44.5Z" fill="#4A5A54" />
        <path d="M3 53.5H20M40 53.5H57M2 58.5H22M38 58.5H58" stroke="#D9DEDF" strokeWidth="2.4" />
        <Head sk="#9A6B44" />
        <path d="M22.4 27Q23 35 30 37.5Q37 35 37.6 27Q34 31.5 30 31.5Q26 31.5 22.4 27Z" fill="#2B1B12" opacity=".38" />
        <path d="M19.5 19Q19.5 7 30 7Q40.5 7 40.5 19Z" fill="#F4F4EF" />
        <rect x="17.5" y="17.5" width="25" height="4" rx="2" fill="#F4F4EF" />
        <path d="M30 7.5V17.5" stroke="#B9BDB5" strokeWidth="2" />
      </Frame>
      <Frame x={62} i={1} bg="#D5DFD3">
        <path d={SH} fill="#5E7F5A" />
        <path d="M0 55Q9 45 24 43.5L30 53L17 60H0Z" fill="#C9A24B" />
        <path d="M22 44L30 52L38 44" fill="none" stroke="#486646" strokeWidth="2" />
        <Head sk="#8D5524" />
        <path d="M21.4 26Q20.2 10.5 30 10.5Q39.8 10.5 38.6 26Q37.5 17 30 17Q22.5 17 21.4 26Z" fill="#2B1B12" />
        <circle cx="30" cy="8.5" r="5.2" fill="#2B1B12" />
        <circle cx="21.7" cy="28.6" r="1.3" fill="#D9A441" />
        <circle cx="38.3" cy="28.6" r="1.3" fill="#D9A441" />
      </Frame>
      <Frame x={124} i={2} bg="#DAD8CF">
        <path d={SH} fill="#8FA9BE" />
        <path d="M22 44.5L30 54L38 44.5Z" fill="#5F7D94" />
        <rect x="2" y="43" width="11" height="4" rx="1.5" fill="#26364F" />
        <rect x="47" y="43" width="11" height="4" rx="1.5" fill="#26364F" />
        <Head sk="#B07E58" />
        <ellipse cx="22.6" cy="21" rx="1.4" ry="3" fill="#A3A39E" />
        <ellipse cx="37.4" cy="21" rx="1.4" ry="3" fill="#A3A39E" />
        <path d="M24 31.2Q27 29.2 30 31Q33 29.2 36 31.2Q33 33 30 32Q27 33 24 31.2Z" fill="#6A6A66" />
        <path d="M19.5 18Q19.5 7.5 30 7.5Q40.5 7.5 40.5 18Z" fill="#26364F" />
        <rect x="18" y="17" width="24" height="3.4" rx="1.4" fill="#1B2840" />
        <circle cx="30" cy="12.6" r="2.2" fill="#D9A441" />
      </Frame>
    </svg>
  );
}
