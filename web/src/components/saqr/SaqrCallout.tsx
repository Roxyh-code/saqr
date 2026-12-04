import { Card } from "@/components/ui/Card";
import { Saqr } from "./Saqr";
import type { SaqrMood } from "@/lib/saqr-mood";

/** Render checked text, never generate prose here. */
export function SaqrCallout({ mood, line }: { mood: SaqrMood; line: string }) {
  return (
    <Card tone="accent" className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 !rounded-tile">
      <Saqr mood={mood} size={72} />
      <div className="grid min-w-0 gap-2">
        <h2 className="text-title font-extrabold">Saqr says</h2>
        <p className="break-words text-body font-semibold">{line}</p>
      </div>
    </Card>
  );
}
