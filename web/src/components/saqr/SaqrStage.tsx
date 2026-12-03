import { FlightPath } from "./FlightPath";
import { Saqr } from "./Saqr";
import { VerdictSticker } from "./VerdictSticker";

// The character is independent of its stage. This variant is purely illustrative.
export function SaqrStage({ examples = false }: { examples?: boolean }) {
  return (
    <div className="saqr-character-stage" data-saqr-stage="" aria-hidden="true">
      <div className="saqr-stage-blob" />
      <FlightPath />
      <Saqr mood="wave" className="saqr-stage-bird" />
      {examples && (
        <>
          <span className="saqr-stage-example-label">Example checks</span>
          <VerdictSticker tone="clear" className="saqr-sticker-first">TRN valid</VerdictSticker>
          <VerdictSticker tone="high" className="saqr-sticker-second">VAT off by 1 AED</VerdictSticker>
          <VerdictSticker tone="medium" className="saqr-sticker-third">Duplicate?</VerdictSticker>
        </>
      )}
    </div>
  );
}
