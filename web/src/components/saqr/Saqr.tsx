// Provisional wave vector ported from docs/design/saqr-ui-reference.html.
// Other moods and final character artwork belong to Phase 7.
type SaqrProps = { mood: "wave"; className?: string };

export function Saqr({ mood, className = "" }: SaqrProps) {
  return (
    <svg aria-hidden="true" focusable="false" data-mood={mood} data-saqr-art="" viewBox="0 0 200 204" className={`block h-auto w-full ${className}`}>
      <path d="M146 118Q186 98 180 48Q156 76 132 108Z" fill="#8F5E2C"/>
      <path d="M48 112Q32 152 58 182Q72 152 68 120Z" fill="#8F5E2C"/>
      <ellipse cx="100" cy="132" rx="56" ry="58" fill="var(--saqr-brand-mark)"/>
      <ellipse cx="100" cy="148" rx="37" ry="40" fill="#FBEFD9"/>
      <path d="M86 136q3 6 0 9q-3-3 0-9zM100 132q3 6 0 9q-3-3 0-9zM114 136q3 6 0 9q-3-3 0-9zM92 152q3 6 0 9q-3-3 0-9zM108 152q3 6 0 9q-3-3 0-9z" fill="#C9975C"/>
      <circle cx="100" cy="78" r="47" fill="var(--saqr-brand-mark)"/>
      <ellipse cx="100" cy="90" rx="35" ry="27" fill="#FBEFD9"/>
      <path d="M53 82Q54 32 100 30Q146 32 147 82Q130 64 100 66Q70 64 53 82Z" fill="#6B4524"/>
      <path d="M70 82Q63 100 72 116Q80 102 80 86ZM130 82Q137 100 128 116Q120 102 120 86Z" fill="#6B4524"/>
      <path d="M75 87Q85 76 95 87M105 87Q115 76 125 87" fill="none" stroke="#1E2629" strokeWidth="4.5" strokeLinecap="round"/>
      <ellipse cx="68" cy="102" rx="7" ry="4" fill="#F2A49A"/>
      <ellipse cx="132" cy="102" rx="7" ry="4" fill="#F2A49A"/>
      <ellipse cx="100" cy="107" rx="7" ry="5" fill="#7A3A2C"/>
      <path d="M93 98Q100 96 107 98Q107 103 100 106Q96 103 93 100Z" fill="#3A2A1E"/>
      <path d="M91 94Q100 89 109 94L106 99L94 99Z" fill="var(--saqr-gold)"/>
      <path d="M86 188v8M94 188v8M106 188v8M114 188v8" stroke="var(--saqr-gold)" strokeWidth="5" strokeLinecap="round"/>
    </svg>
  );
}
