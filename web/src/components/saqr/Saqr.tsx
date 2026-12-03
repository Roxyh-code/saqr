// Provisional decorative wave artwork. Other moods and motion belong to Phase 7.
// Keep the supported mood explicit until corresponding assets exist.
type SaqrProps = { mood: "wave" };

export function Saqr({ mood }: SaqrProps) {
  return (
    <svg aria-hidden="true" focusable="false" data-mood={mood} viewBox="0 0 400 300" className="block h-auto w-full">
      <path d="M91 73C155 12 310 9 369 73C392 100 392 174 365 219C330 280 224 290 151 267C71 243 52 167 68 116C73 99 81 85 91 73Z" fill="var(--saqr-surface-accent)" />
      <path d="M16 259C93 191 67 146 146 125C230 102 259 225 320 173C366 127 298 72 369 40" fill="none" stroke="var(--saqr-surface)" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="209" cy="259" rx="58" ry="7" fill="var(--saqr-foreground)" opacity=".13" />
      <g strokeLinejoin="round">
        <path d="M251 153Q291 115 306 72Q320 132 269 170Z" fill="#98642F" />
        <path d="M267 147L298 103" stroke="#68431F" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="206" cy="185" rx="64" ry="70" fill="#A8753C" />
        <ellipse cx="208" cy="200" rx="42" ry="50" fill="#F8EBD1" />
        <path d="M156 156Q125 186 151 244Q177 224 171 181Z" fill="#93602E" />
        <path d="M150 189Q153 212 163 225" fill="none" stroke="#68431F" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="205" cy="111" rx="59" ry="53" fill="#68431F" />
        <path d="M147 112Q160 87 204 91Q250 91 263 116Q257 156 206 162Q160 159 147 112Z" fill="#B58243" />
        <ellipse cx="184" cy="126" rx="24" ry="29" fill="#F8EBD1" />
        <ellipse cx="226" cy="126" rx="24" ry="29" fill="#F8EBD1" />
        <path d="M165 125Q178 111 191 125M218 125Q231 111 244 125" stroke="#253331" strokeWidth="5" fill="none" strokeLinecap="round" />
        <ellipse cx="167" cy="139" rx="8" ry="4" fill="#D99885" />
        <ellipse cx="244" cy="139" rx="8" ry="4" fill="#D99885" />
        <path d="M196 132Q205 127 214 132L205 144Z" fill="#E9B83F" />
        <path d="M199 144Q205 150 211 144Q211 155 205 155Q199 155 199 144Z" fill="#68431F" />
        <g fill="#C7955A">
          <ellipse cx="191" cy="186" rx="2.5" ry="6" /><ellipse cx="213" cy="182" rx="2.5" ry="6" /><ellipse cx="229" cy="188" rx="2.5" ry="6" />
          <ellipse cx="201" cy="208" rx="2.5" ry="6" /><ellipse cx="221" cy="214" rx="2.5" ry="6" /><ellipse cx="208" cy="233" rx="2.5" ry="6" />
        </g>
        <g stroke="#E9B83F" strokeWidth="7" strokeLinecap="round">
          <path d="M192 247V257M202 248V259M216 248V259M226 247V257" />
        </g>
      </g>
    </svg>
  );
}
