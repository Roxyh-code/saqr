import { expect, type Page } from "@playwright/test";

export async function installCameraFixture(page: Page, mode: "live" | "denied" | "unsupported" | "late" | "deferred-denied") {
  await page.addInitScript((mode) => {
    if (mode === "unsupported") {
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
      return;
    }
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async (constraints: MediaStreamConstraints) => {
          if (constraints.audio !== false) throw new Error("Camera must not request audio");
          if (mode === "deferred-denied") {
            await new Promise<void>(resolve => {
              window.addEventListener("saqr-test-deny-camera", () => resolve(), { once: true });
              document.documentElement.dataset.cameraRequested = "true";
            });
            throw new DOMException("Permission denied", "NotAllowedError");
          }
          if (mode === "denied") throw new DOMException("Permission denied", "NotAllowedError");
          const canvas = document.createElement("canvas");
          canvas.width = 640; canvas.height = 480;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Synthetic canvas unavailable");
          let frame = 0;
          function paint() {
            if (!context) return;
            context.fillStyle = "#eee"; context.fillRect(0, 0, 640, 480);
            context.fillStyle = "#163b3a"; context.fillRect(40, 40, 560, 50);
            context.fillRect(40, 120, 300 + frame++ % 20, 12);
          }
          paint();
          const stream = canvas.captureStream(15);
          const track = stream.getVideoTracks()[0];
          const stop = track.stop.bind(track);
          const timer = window.setInterval(paint, 70);
          track.stop = () => {
            clearInterval(timer); stop();
            document.documentElement.dataset.cameraStopped = "true";
          };
          document.documentElement.dataset.cameraRequested = "true";
          if (mode === "late") {
            await new Promise<void>(resolve => window.setTimeout(resolve, 1800));
          }
          return stream;
        },
      },
    });
  }, mode);
}

export async function openScanner(page: Page) {
  await page.goto("/clients");
  await page.getByRole("radio", { name: "Example Al Noor Trading" }).check();
  await page.getByRole("button", { name: "Open camera" }).click();
  await expect(page).toHaveURL(/\/batches\/[^/]+\/scan$/);
}
