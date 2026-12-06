"use client";

import { useEffect, useState, type RefObject } from "react";
import { containRect, frameMoved, requestPreview, type PreviewResult } from "@/lib/live-scan-preview";

const SAMPLE_MS = 250;
const STABLE_MS = 1000;
const REQUEST_INTERVAL = 3000;
type Phase = "hold" | "checking" | "unavailable" | PreviewResult["status"];

function signature(canvas: HTMLCanvasElement, source: CanvasImageSource): Uint8Array {
  const context = canvas.getContext("2d", {willReadFrequently:true});
  if (!context) throw new Error("Camera sampling unavailable");
  context.drawImage(source,0,0,canvas.width,canvas.height);
  const pixels = context.getImageData(0,0,canvas.width,canvas.height).data;
  const values = new Uint8Array(pixels.length/4);
  for(let i=0;i<values.length;i++) values[i] = (pixels[i*4]*3+pixels[i*4+1]*6+pixels[i*4+2])/10;
  return values;
}

export function LiveScanPreview({videoRef}:{videoRef:RefObject<HTMLVideoElement|null>}) {
  const [phase,setPhase] = useState<Phase>("hold");
  const [result,setResult] = useState<PreviewResult|null>(null);
  const [rect,setRect] = useState<ReturnType<typeof containRect>>(null);

  useEffect(()=>{
    const video = videoRef.current;
    if (!video) return;
    let active = true;
    let previous: Uint8Array|null = null;
    let anchor: Uint8Array|null = null;
    let stableSince = performance.now();
    let lastRequest = -Infinity;
    let checked = false;
    let inflight: AbortController|null = null;
    let sourceSize = "";
    let epoch = 0;
    const small = document.createElement("canvas");
    small.width=80;small.height=45;
    const frame = document.createElement("canvas");

    function invalidate(now:number) {
      epoch++;
      inflight?.abort();
      anchor=null; previous=null; checked=false; stableSince=now;
      setResult(null);setPhase("hold");
    }
    function layout() {
      setRect(containRect(video!.clientWidth,video!.clientHeight,video!.videoWidth,video!.videoHeight));
    }
    const observer = new ResizeObserver(layout);
    observer.observe(video);
    layout();

    async function inspect(mark:Uint8Array, generation:number) {
      const controller = new AbortController();
      inflight=controller;
      setPhase("checking");
      const deadline = setTimeout(()=>controller.abort(),8000);
      try {
        const scale = Math.min(1,1600/Math.max(video!.videoWidth,video!.videoHeight),Math.sqrt(1_900_000/(video!.videoWidth*video!.videoHeight)));
        frame.width=Math.max(1,Math.floor(video!.videoWidth*scale));frame.height=Math.max(1,Math.floor(video!.videoHeight*scale));
        const context=frame.getContext("2d");
        if(!context) throw new Error("No canvas");
        context.drawImage(video!,0,0,frame.width,frame.height);
        const sampled=signature(small,frame);
        if(frameMoved(mark,sampled)) { if(active) invalidate(performance.now()); return; }
        const blob=await new Promise<Blob>((resolve,reject)=>frame.toBlob(value=>value?resolve(value):reject(new Error("No frame")),"image/jpeg",.9));
        if(!active||generation!==epoch||controller.signal.aborted) return;
        if(blob.size>1_500_000) throw new Error("Large frame");
        const next=await requestPreview(blob,controller.signal);
        if(!active||generation!==epoch||controller.signal.aborted) return;
        // Recheck current source against exact request scene before drawing any box.
        if(document.hidden || frameMoved(sampled,signature(small,video!))) { invalidate(performance.now()); return; }
        setResult(next);setPhase(next.status);
      } catch {
        if(active && generation===epoch) { setResult(null);setPhase("unavailable"); }
      } finally {
        clearTimeout(deadline);
        if(inflight===controller) inflight=null;
      }
    }
    function tick() {
      if(!active || document.hidden || video!.readyState<2 || !video!.videoWidth || !video!.videoHeight) {
        if(previous||anchor) invalidate(performance.now());
        return;
      }
      try {
        const now=performance.now();
        const dimensions=video!.videoWidth+":"+video!.videoHeight;
        if(sourceSize!==dimensions) { sourceSize=dimensions;invalidate(now);layout(); }
        const current=signature(small,video!);
        if((previous && frameMoved(previous,current)) || (anchor && frameMoved(anchor,current))) invalidate(now);
        if(!anchor) anchor=current;
        previous=current;
        if(!checked&&!inflight&&now-stableSince>=STABLE_MS&&now-lastRequest>=REQUEST_INTERVAL) {
          checked=true;lastRequest=now;void inspect(current,epoch);
        }
      } catch { invalidate(performance.now());setPhase("unavailable"); }
    }
    function hidden() { if(document.hidden) invalidate(performance.now()); }
    document.addEventListener("visibilitychange",hidden);
    const interval=setInterval(tick,SAMPLE_MS);
    return ()=>{
      active=false;epoch++;inflight?.abort();clearInterval(interval);observer.disconnect();
      document.removeEventListener("visibilitychange",hidden);
    };
  },[videoRef]);

  const message = phase==="possible_mismatch"
    ? result?.boxes[0]?.field==="total_vat_fils" ? "Possible VAT amount mismatch" : "Possible total mismatch"
    : phase==="checking" ? "Checking stable frame…" : phase==="no_hint" ? "No arithmetic hint — full check still needed"
    : phase==="insufficient" ? "Couldn’t read all totals — capture to check" : phase==="unavailable" ? "Live preview unavailable — capture to check" : "Hold invoice steady";
  return <>
    {rect&&result?.status==="possible_mismatch"&&<div aria-hidden="true" className="pointer-events-none absolute z-10" style={rect}>
      {result.boxes.map(box=><span key={box.field} data-live-preview-box={box.field} className="absolute rounded-sm border-2 border-dashed border-amber-400 bg-amber-400/15" style={{left:box.x*100+"%",top:box.y*100+"%",width:box.width*100+"%",height:box.height*100+"%"}}/>)}
    </div>}
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 grid justify-items-center gap-1">
      <p role="status" className="max-w-full rounded-control bg-camera/95 px-3 py-2 text-center text-support font-semibold text-primary-foreground">{message}</p>
      {phase==="possible_mismatch"&&<p className="rounded-control bg-camera/95 px-2 py-1 text-center text-label text-primary-foreground">Preliminary preview only</p>}
    </div>
  </>;
}
