"use client";

import { useEffect, useRef, useState } from "react";
import { cameraFailure, releaseStream, type CameraFailure } from "@/lib/camera";

type CameraState =
  | { phase: "requesting" | "live" | "paused" }
  | { phase: "blocked"; reason: CameraFailure };

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>({ phase: "requesting" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    let active = true;
    let stream: MediaStream | null = null;

    function stop() {
      const current = stream;
      stream = null;
      if (video) video.srcObject = null;
      current?.getVideoTracks().forEach(track => track.removeEventListener("ended", ended));
      releaseStream(current);
    }

    function finish(next: CameraState) {
      if (!active) return;
      active = false;
      stop();
      setState(next);
    }

    function ended() { finish({ phase: "blocked", reason: "unavailable" }); }
    function pause() { finish({ phase: "paused" }); }
    function onVisibility() { if (document.hidden) pause(); }

    async function open() {
      // Defer the request so Strict Mode's disposed setup cannot open a second camera.
      await Promise.resolve();
      if (!active) return;
      if (document.hidden) { pause(); return; }
      if (!window.isSecureContext) { finish({ phase: "blocked", reason: "insecure" }); return; }
      if (!video || !navigator.mediaDevices?.getUserMedia) { finish({ phase: "blocked", reason: "unavailable" }); return; }
      try {
        const result = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!active) { releaseStream(result); return; }
        stream = result;
        const tracks = stream.getVideoTracks();
        if (!tracks.length || tracks.every(track => track.readyState === "ended")) throw new Error("No live camera track");
        tracks.forEach(track => track.addEventListener("ended", ended));
        video.srcObject = stream;
        await video.play();
        if (active) setState({ phase: "live" });
      } catch (error) {
        finish({ phase: "blocked", reason: cameraFailure(error) });
      }
    }

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pause);
    void open();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pause);
      stop();
    };
  }, [attempt]);

  function retry() {
    setState({ phase: "requesting" });
    setAttempt(value => value + 1);
  }

  return { videoRef, state, retry };
}
