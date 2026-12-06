// Aligned provisional vector artwork; approved clay assets remain task 7.01.
import type { SaqrMood } from "@/lib/saqr-mood";

type SaqrProps = { mood: SaqrMood; size?: number; className?: string; speaking?: boolean };

export function Saqr({ mood, size, className = "", speaking = false }: SaqrProps) {
  const happy = mood === "wave" || mood === "celebrate";
  const alarmed = mood === "alarmed";
  const risk = alarmed || mood === "suspicious";
  const spread = alarmed || mood === "celebrate";
  return (
    <svg aria-hidden="true" focusable="false" data-mood={mood} data-speaking={speaking ? "true" : undefined} data-saqr-art="" viewBox="0 0 200 204" style={size === undefined ? undefined : { width: size, maxWidth: "100%" }} className={`block h-auto w-full ${className}`}>
      <g key={mood} className="saqr-pose">
      <g className="saqr-body-motion">
      <path className={spread ? "saqr-reaction-wing-right" : happy ? "saqr-raised-wing" : undefined} d={spread || happy ? "M146 118Q186 98 180 48Q156 76 132 108Z" : "M148 113Q179 144 156 178Q141 155 132 124Z"} fill="#8F5E2C"/>
      <path className={spread ? "saqr-reaction-wing-left" : undefined} d={spread ? "M52 118Q14 98 20 48Q44 76 68 108Z" : "M48 112Q32 152 58 182Q72 152 68 120Z"} fill="#8F5E2C"/>
      <ellipse cx="100" cy="132" rx="56" ry="58" fill="var(--saqr-brand-mark)"/>
      <ellipse cx="100" cy="148" rx="37" ry="40" fill="#FBEFD9"/>
      <path d="M86 136q3 6 0 9q-3-3 0-9zM100 132q3 6 0 9q-3-3 0-9zM114 136q3 6 0 9q-3-3 0-9zM92 152q3 6 0 9q-3-3 0-9zM108 152q3 6 0 9q-3-3 0-9z" fill="#C9975C"/>
      <g className={mood === "thinking" ? "saqr-thinking-head" : mood === "suspicious" ? "saqr-suspicious-head" : undefined}>
      {alarmed && <path d="M77 48L81 23L100 36L120 20L124 48Z" fill="#A52A24"/>}
      <circle cx="100" cy="78" r="47" fill="var(--saqr-brand-mark)"/>
      <ellipse cx="100" cy="90" rx="35" ry="27" fill="#FBEFD9"/>
      <path d="M53 82Q54 32 100 30Q146 32 147 82Q130 64 100 66Q70 64 53 82Z" fill="#6B4524"/>
      <path d="M70 82Q63 100 72 116Q80 102 80 86ZM130 82Q137 100 128 116Q120 102 120 86Z" fill="#6B4524"/>
      {happy || mood === "blink" ? <path d={mood === "blink" ? "M75 87Q85 92 95 87M105 87Q115 92 125 87" : "M75 87Q85 76 95 87M105 87Q115 76 125 87"} fill="none" stroke="#1E2629" strokeWidth="4.5" strokeLinecap="round"/> :
        <g className="saqr-idle-eyes">
          {mood === "suspicious" ? <path d="M76 86L94 89M106 89L124 86" stroke="#1E2629" strokeWidth="4.5" strokeLinecap="round"/> :
            <><ellipse cx="85" cy="86" rx={alarmed ? 7 : 5} ry={alarmed ? 9 : 7} fill="#1E2629"/><ellipse cx="115" cy="86" rx={alarmed ? 7 : 5} ry={alarmed ? 9 : 7} fill="#1E2629"/></>}
        </g>}
      <ellipse cx="68" cy="102" rx="7" ry="4" fill="#F2A49A"/>
      <ellipse cx="132" cy="102" rx="7" ry="4" fill="#F2A49A"/>
      {(speaking || mood === "talking" || alarmed || happy) && <ellipse className="saqr-mouth" cx="100" cy="107" rx="7" ry="5" fill="#7A3A2C"/>}
      <path d="M93 98Q100 96 107 98Q107 103 100 106Q96 103 93 100Z" fill="#3A2A1E"/>
      <path d="M91 94Q100 89 109 94L106 99L94 99Z" fill="var(--saqr-gold)"/>
      </g>
      <path d="M86 188v8M94 188v8M106 188v8M114 188v8" stroke="var(--saqr-gold)" strokeWidth="5" strokeLinecap="round"/>
      </g>
      {risk && <g data-risk-mark="" className="saqr-risk-mark"><circle cx="166" cy="38" r="19" fill={alarmed ? "#A52A24" : "#F2C14E"}/>
        <path d={alarmed ? "M166 28V39M166 46v.2" : "M159 31Q166 23 172 31Q177 38 166 40V41M166 47v.2"} fill="none" stroke={alarmed ? "#fff" : "#805200"} strokeWidth="4" strokeLinecap="round"/></g>}
      {mood === "thinking" && <g fill="#39434B"><circle className="saqr-think-dot" cx="149" cy="20" r="4"/><circle className="saqr-think-dot" cx="163" cy="20" r="4"/><circle className="saqr-think-dot" cx="177" cy="20" r="4"/></g>}
      {mood === "celebrate" && <g className="saqr-celebrate-stars" fill="var(--saqr-gold)"><path d="M35 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/><path d="M165 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/></g>}
      </g>
    </svg>
  );
}
