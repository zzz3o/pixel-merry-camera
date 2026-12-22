import {useCallback, useEffect, useRef, useState} from 'react';
import {
  OUT_H,
  OUT_W,
  OV_H,
  OV_W,
  applyFilter,
  drawDemoScene,
  drawFrame,
  drawSnow,
  hardenAlpha,
  makeSnow,
  pixelText,
  stepSnow,
  type FilterId,
  type FrameId,
} from './render';

/**
 * pixel – 8-bit look: low-res, palette, dither
 * deco  – the normal camera picture with pixel Christmas decorations on top
 * plain – the normal camera picture, nothing added
 */
export type CameraMode = 'pixel' | 'deco' | 'plain';

export interface CameraSettings {
  mode: CameraMode;
  frame: FrameId;
  filter: FilterId;
  pixelSize: number;
  hasSnow: boolean;
  isMirrored: boolean;
  hasSound: boolean;
}

/**
 * off         – nothing requested yet (waiting for the user's tap)
 * starting    – permission prompt / stream opening
 * camera      – live camera
 * denied      – the user or the browser blocked camera access
 * unavailable – no camera found, or it is busy in another app
 * insecure    – page is not https/localhost, so browsers hide the camera
 * demo        – animated stand-in scene the user chose
 */
export type SourceKind =
  | 'off'
  | 'starting'
  | 'camera'
  | 'denied'
  | 'unavailable'
  | 'insecure'
  | 'demo';

const DEMO_W = 640;
const DEMO_H = 480;
const PAUSE_BETWEEN_SHOTS = 1100;

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

let audioCtx: AudioContext | null = null;
export function chip(notes: [number, number][], type: OscillatorType = 'square') {
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    let t = ctx.currentTime;
    for (const [freq, dur] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur * 0.9;
    }
  } catch {
    /* audio is a nicety */
  }
}

interface Session {
  total: number;
  taken: number;
  seconds: number;
  nextAt: number;
}

export function usePixelCamera(
  settings: CameraSettings,
  onCapture: (dataUrl: string, index: number) => void,
  onSessionEnd: () => void,
) {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const settingsRef = useRef(settings);
  const onCaptureRef = useRef(onCapture);
  const onEndRef = useRef(onSessionEnd);
  const sessionRef = useRef<Session | null>(null);
  const countdownEnd = useRef<number | null>(null);
  const lastTick = useRef<number | null>(null);
  const flashUntil = useRef(0);

  const [source, setSource] = useState<SourceKind>('off');
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shotsTaken, setShotsTaken] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    settingsRef.current = settings;
    onCaptureRef.current = onCapture;
    onEndRef.current = onSessionEnd;
  });

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(
    async (face: 'user' | 'environment' = facing) => {
      stopStream();
      if (!window.isSecureContext) {
        setSource('insecure');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setSource('unavailable');
        return;
      }
      setSource('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: face, width: {ideal: 1280}, height: {ideal: 960}},
          audio: false,
        });
        streamRef.current = stream;
        let video = videoRef.current;
        if (!video) {
          video = document.createElement('video');
          video.playsInline = true;
          video.muted = true;
          videoRef.current = video;
        }
        video.srcObject = stream;
        await video.play();
        setSource('camera');
        const devices = await navigator.mediaDevices.enumerateDevices();
        setHasMultipleCameras(devices.filter(d => d.kind === 'videoinput').length > 1);
      } catch (err) {
        const name = (err as DOMException)?.name;
        setSource(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable');
      }
    },
    [facing, stopStream],
  );

  // If the site already has camera permission, open the camera right away;
  // otherwise wait for the user's tap so the browser prompt has context.
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({name: 'camera' as PermissionName})
      .then(status => {
        if (cancelled) return;
        if (status.state === 'granted') void start('user');
        else if (status.state === 'denied') setSource('denied');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      stopStream();
    };
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchToDemo = useCallback(() => {
    stopStream();
    setSource('demo');
  }, [stopStream]);

  const flip = useCallback(() => {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    void start(next);
  }, [facing, start]);

  /** Booth mode: `total` shots, each after a `seconds` countdown. */
  const runSession = useCallback((total: number, seconds: number) => {
    if (sessionRef.current) return;
    sessionRef.current = {total, taken: 0, seconds, nextAt: performance.now() + 400};
    setShotsTaken(0);
    setIsRunning(true);
    if (settingsRef.current.hasSound) chip([[523, 0.08], [659, 0.08], [784, 0.12]]);
  }, []);

  const cancelSession = useCallback(() => {
    sessionRef.current = null;
    countdownEnd.current = null;
    lastTick.current = null;
    setCountdown(null);
    setIsRunning(false);
  }, []);

  // ─── Render loop ──────────────────────────────────────────────────────────
  useEffect(() => {
    const out = canvasEl;
    if (!out) return;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    const low = makeCanvas(OUT_W, OUT_H);
    const lctx = low.getContext('2d', {willReadFrequently: true})!;
    const ov = makeCanvas(OV_W, OV_H);
    const octx = ov.getContext('2d', {willReadFrequently: true})!;
    const demo = makeCanvas(DEMO_W, DEMO_H);
    const dctx = demo.getContext('2d')!;
    const flakes = makeSnow();
    let raf = 0;

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const s = settingsRef.current;
      const isPixel = s.mode === 'pixel';
      // Pixel mode samples into a tiny canvas; the other modes keep full size.
      const lw = isPixel ? Math.max(16, Math.round(OUT_W / s.pixelSize)) : OUT_W;
      const lh = isPixel ? Math.max(12, Math.round(OUT_H / s.pixelSize)) : OUT_H;
      if (low.width !== lw || low.height !== lh) {
        low.width = lw;
        low.height = lh;
      }

      // 1) source → working canvas, cover-cropped to 4:3, mirrored like a mirror
      const video = videoRef.current;
      const live = !!streamRef.current && !!video && video.readyState >= 2;
      let src: CanvasImageSource;
      let sw: number;
      let sh: number;
      if (live && video) {
        src = video;
        sw = video.videoWidth;
        sh = video.videoHeight;
      } else {
        drawDemoScene(dctx, DEMO_W, DEMO_H, t);
        src = demo;
        sw = DEMO_W;
        sh = DEMO_H;
      }
      let cw = sw;
      let ch = sh;
      if (sw / sh > 4 / 3) cw = (sh * 4) / 3;
      else ch = (sw * 3) / 4;
      lctx.save();
      lctx.imageSmoothingEnabled = true;
      lctx.imageSmoothingQuality = 'high';
      if (s.isMirrored && live) {
        lctx.translate(lw, 0);
        lctx.scale(-1, 1);
      }
      lctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, lw, lh);
      lctx.restore();

      // 2) pixel mode only: palette + dither, then a hard-edged upscale
      if (isPixel) {
        const img = lctx.getImageData(0, 0, lw, lh);
        applyFilter(img, s.filter);
        lctx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
      } else {
        ctx.imageSmoothingEnabled = true;
      }
      ctx.drawImage(low, 0, 0, lw, lh, 0, 0, OUT_W, OUT_H);

      // 3) pixel decorations (kept in the shot): snow + frame. Plain adds none.
      if (s.mode !== 'plain') {
        octx.clearRect(0, 0, OV_W, OV_H);
        if (s.hasSnow) {
          stepSnow(flakes, t);
          drawSnow(octx, flakes);
        }
        drawFrame(octx, s.frame, t);
        hardenAlpha(octx);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ov, 0, 0, OV_W, OV_H, 0, 0, OUT_W, OUT_H);
      }

      // 5) booth session: countdown → capture → pause → next
      const session = sessionRef.current;
      let shouldCapture = false;
      if (session) {
        if (countdownEnd.current === null && t >= session.nextAt) {
          countdownEnd.current = t + session.seconds * 1000;
          lastTick.current = null;
        }
        if (countdownEnd.current !== null) {
          const left = Math.ceil((countdownEnd.current - t) / 1000);
          if (left > 0 && left !== lastTick.current) {
            lastTick.current = left;
            setCountdown(left);
            if (s.hasSound) chip([[660, 0.07]]);
          }
          if (left <= 0) {
            countdownEnd.current = null;
            setCountdown(null);
            shouldCapture = true;
          }
        }
      }

      if (shouldCapture && session) {
        const index = session.taken;
        onCaptureRef.current(out.toDataURL('image/png'), index);
        session.taken += 1;
        setShotsTaken(session.taken);
        flashUntil.current = t + 260;
        if (s.hasSound) chip([[988, 0.05], [1319, 0.12]]);
        if (session.taken >= session.total) {
          sessionRef.current = null;
          setIsRunning(false);
          if (s.hasSound) chip([[784, 0.1], [988, 0.1], [1175, 0.1], [1568, 0.2]]);
          onEndRef.current();
        } else {
          session.nextAt = t + PAUSE_BETWEEN_SHOTS;
        }
      }

      // 6) UI-only layer (never captured): countdown digits, shot counter, flash
      if (countdownEnd.current !== null || session) {
        octx.clearRect(0, 0, OV_W, OV_H);
        if (countdownEnd.current !== null) {
          const left = Math.max(1, Math.ceil((countdownEnd.current - t) / 1000));
          pixelText(octx, String(left), OV_W / 2, OV_H / 2 - 14, {
            size: 28,
            font: 'Galmuri14',
            align: 'center',
            color: '#f2c14e',
            shadow: '#6e0f1d',
          });
        }
        const s2 = sessionRef.current;
        if (s2) {
          pixelText(octx, `${Math.min(s2.taken + 1, s2.total)}/${s2.total}`, 5, 4, {
            color: '#fbf6ea',
            shadow: '#0c1f17',
          });
        }
        hardenAlpha(octx);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(ov, 0, 0, OV_W, OV_H, 0, 0, OUT_W, OUT_H);
      }
      if (t < flashUntil.current) {
        ctx.fillStyle = `rgba(255,255,255,${(flashUntil.current - t) / 260})`;
        ctx.fillRect(0, 0, OUT_W, OUT_H);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [canvasEl]);

  return {
    canvasRef: setCanvasEl,
    source,
    start,
    switchToDemo,
    flip,
    hasMultipleCameras,
    countdown,
    shotsTaken,
    isRunning,
    runSession,
    cancelSession,
  };
}
