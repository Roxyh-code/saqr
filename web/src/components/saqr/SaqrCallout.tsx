"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Saqr } from "./Saqr";
import type { SaqrMood } from "@/lib/saqr-mood";
import { localSpeechVoice, speechLocale } from "@/lib/saqr-speech";

type Playback = "idle" | "starting" | "speaking" | "unavailable";

export function SaqrCallout({ mood, line, onSpeak }: { mood: SaqrMood; line: string; onSpeak?: () => void }) {
  const [playback, setPlayback] = useState<Playback>("idle");
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pathname = usePathname();
  const speaking = playback === "speaking";
  const playing = speaking || playback === "starting";

  function stop() {
    const previous = active.current;
    active.current = null;
    clearTimeout(timeout.current);
    if (previous) {
      previous.onstart = previous.onend = previous.onerror = null;
      window.speechSynthesis?.cancel();
    }
    setPlayback("idle");
  }

  useEffect(() => {
    function cancel() {
      const previous = active.current;
      active.current = null;
      clearTimeout(timeout.current);
      if (previous) {
        previous.onstart = previous.onend = previous.onerror = null;
        window.speechSynthesis?.cancel();
        setPlayback("idle");
      }
    }
    function hidden() { if (document.hidden) cancel(); }
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", cancel);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [line, pathname]);

  function play() {
    if (active.current) { stop(); return; }
    const engine = window.speechSynthesis;
    if (!engine || typeof SpeechSynthesisUtterance === "undefined") { setPlayback("unavailable"); return; }
    try {
      const voice = localSpeechVoice(engine.getVoices(), speechLocale(line));
      if (!voice) { setPlayback("unavailable"); return; }
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.94;
      active.current = utterance;
      setPlayback("starting");
      function finish(state: Playback) {
        if (active.current !== utterance) return;
        active.current = null;
        clearTimeout(timeout.current);
        setPlayback(state);
      }
      utterance.onstart = () => {
        if (active.current !== utterance) return;
        clearTimeout(timeout.current);
        setPlayback("speaking");
        onSpeak?.();
      };
      utterance.onend = () => finish("idle");
      utterance.onerror = () => finish("unavailable");
      timeout.current = setTimeout(() => {
        if (active.current !== utterance) return;
        finish("unavailable");
        engine.cancel();
      }, 8000);
      engine.speak(utterance);
    } catch {
      stop();
      setPlayback("unavailable");
    }
  }

  return (
    <Card tone="accent" className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 !rounded-tile">
      <Saqr mood={mood} size={72} speaking={speaking} />
      <div className="grid min-w-0 gap-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-1">
          <h2 className="text-title font-extrabold">Saqr says</h2>
          <button type="button" onClick={play} aria-label={playing ? "Stop Saqr" : "Listen to Saqr"}
            className="grid size-11 shrink-0 place-items-center rounded-pill bg-foreground text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {playing ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
              : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>}
          </button>
        </div>
        <p className="break-words text-body font-semibold">{line}</p>
        {playback === "unavailable" && <p role="status" className="text-support text-muted">Voice unavailable on this device. Try again or read the explanation.</p>}
        {playback === "starting" && <p role="status" className="text-support text-muted">Starting voice…</p>}
      </div>
    </Card>
  );
}
