import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  Hand,
  Play,
  Square,
} from 'lucide-react';

export type InputSourceMode = 'webcam' | 'switch' | 'demo';
export type EyeVisualStatus = 'Open' | 'Closed' | 'Blinking';
export type EngineBackend = 'mediapipe' | 'optical-fallback' | 'simulator';

export interface EyeROI {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BlinkTimingConfig {
  threshold: number; // normalized 0..1 openness threshold
  shortMinMs: number; // e.g. 100ms
  shortMaxMs: number; // e.g. 400ms
  longMinMs: number; // e.g. 500ms
  longMaxMs: number; // e.g. 1500ms
  debounceMs: number; // e.g. 140ms
}

interface EyeSensorViewportProps {
  mode: InputSourceMode;
  onModeChange: (mode: InputSourceMode) => void;
  isActive: boolean;
  onToggleActive: () => void;
  timing: BlinkTimingConfig;
  roi: EyeROI;
  onRoiChange: (roi: EyeROI) => void;
  onSignalFrame: (
    openness: number,
    isClosed: boolean,
    meta: {
      faceDetected: boolean;
      eyeStatus: EyeVisualStatus;
      ear: number;
      confidence: number;
      backend: EngineBackend;
    }
  ) => void;
  onBlinkCompleted: (durationMs: number, confidence: number) => void;
  onCalibrationSample?: (openness: number) => void;
  calibratingState: 'idle' | 'open' | 'closed';
  demoActiveText: string | null;
  onStartDemo: () => void;
  onStopDemo: () => void;
  demoBlinkClosed: boolean;
  lastBlinkBanner: string | null;
}

// Standard MediaPipe 468/478-point landmark indices for Eye Aspect Ratio (EAR)
const LEFT_EYE_EAR_IDX = [33, 160, 158, 133, 153, 144];
const RIGHT_EYE_EAR_IDX = [362, 385, 387, 263, 373, 380];
const LEFT_EYE_CONTOUR = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const RIGHT_EYE_CONTOUR = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];

interface Point2D {
  x: number;
  y: number;
}

function dist2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function computeEAR(landmarks: Point2D[], indices: number[]): number {
  const [p1, p2, p3, p4, p5, p6] = indices.map((i) => landmarks[i]);
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3;
  const v1 = dist2D(p2, p6);
  const v2 = dist2D(p3, p5);
  const h = dist2D(p1, p4);
  if (h <= 0.0001) return 0.3;
  return (v1 + v2) / (2.0 * h);
}

export const EyeSensorViewport: React.FC<EyeSensorViewportProps> = ({
  mode,
  onModeChange,
  isActive,
  onToggleActive,
  timing,
  roi,
  onRoiChange,
  onSignalFrame,
  onBlinkCompleted,
  onCalibrationSample,
  calibratingState,
  demoActiveText,
  onStartDemo,
  onStopDemo,
  demoBlinkClosed,
  lastBlinkBanner,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback'>('idle');
  const [manualPressClosed, setManualPressClosed] = useState(false);
  const [draggingRoi, setDraggingRoi] = useState(false);
  const [liveBlinkMs, setLiveBlinkMs] = useState(0);
  const [faceDetectedUI, setFaceDetectedUI] = useState(false);
  const [eyeStatusUI, setEyeStatusUI] = useState<EyeVisualStatus>('Open');

  // Blink state tracking & debounce refs
  const blinkDetectedRef = useRef(false);
  const blinkStartTimeRef = useRef<number>(0);
  const lastBlinkEndedAtRef = useRef<number>(0);
  const faceStableCountRef = useRef<number>(0);
  const smoothValueRef = useRef<number>(0.78);
  const lastFrameEmitRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const lastConfidenceRef = useRef<number>(0.95);

  const timingRef = useRef(timing);
  timingRef.current = timing;
  const roiRef = useRef(roi);
  roiRef.current = roi;
  const calibratingRef = useRef(calibratingState);
  calibratingRef.current = calibratingState;

  // Hold 'B' key in Switch mode to simulate blink
  useEffect(() => {
    if (mode !== 'switch') {
      setManualPressClosed(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyB' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        setManualPressClosed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyB') {
        setManualPressClosed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode]);

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    blinkDetectedRef.current = false;
    faceStableCountRef.current = 0;
  }, []);

  // Load MediaPipe FaceLandmarker when webcam mode becomes active
  useEffect(() => {
    let cancelled = false;

    async function ensureLandmarker() {
      if (mode !== 'webcam' || !isActive || landmarkerRef.current) return;
      setModelStatus('loading');
      const originalConsoleError = console.error;
      console.error = (...args: unknown[]) => {
        const text = args.map((a) => String(a)).join(' ');
        if (text.startsWith('INFO:') || text.includes('Created TensorFlow Lite')) {
          console.info(...args);
          return;
        }
        originalConsoleError(...args);
      };

      try {
        const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        const modelUrl =
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

        let instance: FaceLandmarker;
        try {
          instance = await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
          });
        } catch {
          instance = await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: true,
          });
        }

        if (cancelled) {
          instance.close();
          return;
        }
        landmarkerRef.current = instance;
        setModelStatus('ready');
      } catch {
        if (!cancelled) {
          // Graceful local optical fallback if external .task model is blocked/offline
          setModelStatus('fallback');
        }
      } finally {
        console.error = originalConsoleError;
      }
    }

    ensureLandmarker();
    return () => {
      cancelled = true;
    };
  }, [mode, isActive]);

  // Clean up landmarker on unmount
  useEffect(() => {
    return () => {
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  // Start / Stop Webcam stream
  useEffect(() => {
    let cancelled = false;

    async function initCamera() {
      setCameraError(null);
      if (mode !== 'webcam' || !isActive) {
        stopWebcam();
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Webcam access is not supported in this browser. Switch to Touch / Key Switch or Demo mode.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'Camera permission was denied. Please click the camera icon in your browser address bar to allow access, or use Touch / Key Switch mode.'
              : 'No webcam could be opened on this device. You can test all Morse features using Touch / Key Switch or Demo mode.';
          setCameraError(msg);
        }
      }
    }

    initCamera();
    return () => {
      cancelled = true;
      stopWebcam();
    };
  }, [mode, isActive, stopWebcam]);

  const processBlinkState = useCallback(
    (
      openness: number,
      now: number,
      meta: {
        faceDetected: boolean;
        ear: number;
        confidence: number;
        backend: EngineBackend;
      }
    ) => {
      const cfg = timingRef.current;

      // Ignore false detections during face loss or unstable re-entry
      if (!meta.faceDetected) {
        faceStableCountRef.current = 0;
        if (blinkDetectedRef.current) {
          blinkDetectedRef.current = false;
          setLiveBlinkMs(0);
        }
        setFaceDetectedUI(false);
        setEyeStatusUI('Open');
        if (now - lastFrameEmitRef.current > 40) {
          lastFrameEmitRef.current = now;
          onSignalFrame(openness, false, {
            faceDetected: false,
            eyeStatus: 'Open',
            ear: meta.ear,
            confidence: 0,
            backend: meta.backend,
          });
        }
        return;
      }

      faceStableCountRef.current = Math.min(30, faceStableCountRef.current + 1);
      setFaceDetectedUI(true);

      if (calibratingRef.current !== 'idle') {
        onCalibrationSample?.(openness);
      }

      const isClosed = openness < cfg.threshold;
      const inDebounce = now - lastBlinkEndedAtRef.current < cfg.debounceMs;

      if (isClosed && !blinkDetectedRef.current && !inDebounce && faceStableCountRef.current >= 3) {
        blinkDetectedRef.current = true;
        blinkStartTimeRef.current = now;
        setLiveBlinkMs(0);
      } else if (isClosed && blinkDetectedRef.current) {
        setLiveBlinkMs(now - blinkStartTimeRef.current);
      } else if (!isClosed && blinkDetectedRef.current) {
        const durationMs = now - blinkStartTimeRef.current;
        blinkDetectedRef.current = false;
        lastBlinkEndedAtRef.current = now;
        setLiveBlinkMs(0);

        if (durationMs >= cfg.shortMinMs && durationMs <= cfg.longMaxMs) {
          onBlinkCompleted(durationMs, meta.confidence);
        }
      }

      const eyeStatus: EyeVisualStatus = blinkDetectedRef.current
        ? now - blinkStartTimeRef.current >= cfg.shortMinMs
          ? 'Blinking'
          : 'Closed'
        : isClosed
          ? 'Closed'
          : 'Open';

      setEyeStatusUI(eyeStatus);

      if (now - lastFrameEmitRef.current > 32) {
        lastFrameEmitRef.current = now;
        onSignalFrame(openness, isClosed, {
          faceDetected: true,
          eyeStatus,
          ear: meta.ear,
          confidence: meta.confidence,
          backend: meta.backend,
        });
      }
    },
    [onBlinkCompleted, onCalibrationSample, onSignalFrame]
  );

  // Main render & MediaPipe / optical loop
  useEffect(() => {
    let running = true;

    const renderLoop = (now: number) => {
      if (!running) return;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = requestAnimationFrame(renderLoop);
        return;
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        rafRef.current = requestAnimationFrame(renderLoop);
        return;
      }

      const w = canvas.width;
      const h = canvas.height;

      if (
        mode === 'webcam' &&
        isActive &&
        !cameraError &&
        videoRef.current &&
        videoRef.current.readyState >= 2
      ) {
        const video = videoRef.current;
        // Draw mirrored webcam frame
        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, 0, 0, w, h);
        ctx.restore();

        // Attempt MediaPipe Face Landmarker inference
        if (landmarkerRef.current && modelStatus === 'ready') {
          let result = null;
          if (video.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = video.currentTime;
            try {
              result = landmarkerRef.current.detectForVideo(video, now);
            } catch {
              result = null;
            }
          }

          if (result && result.faceLandmarks && result.faceLandmarks.length > 0) {
            const lm = result.faceLandmarks[0];
            const leftEAR = computeEAR(lm, LEFT_EYE_EAR_IDX);
            const rightEAR = computeEAR(lm, RIGHT_EYE_EAR_IDX);
            const avgEAR = (leftEAR + rightEAR) / 2;

            // Blendshape eyeBlinkLeft / eyeBlinkRight (0 = open, 1 = closed)
            let blinkScore = 0;
            let hasBlendshapes = false;
            if (result.faceBlendshapes && result.faceBlendshapes.length > 0) {
              const cats = result.faceBlendshapes[0].categories;
              const leftCat = cats.find((c) => c.categoryName === 'eyeBlinkLeft');
              const rightCat = cats.find((c) => c.categoryName === 'eyeBlinkRight');
              if (leftCat && rightCat) {
                blinkScore = (leftCat.score + rightCat.score) / 2;
                hasBlendshapes = true;
              }
            }

            // Combine EAR and blendshape score into normalized openness [0..1]
            const earOpenness = Math.max(0, Math.min(1, (avgEAR - 0.12) / 0.22));
            const rawOpenness = hasBlendshapes
              ? earOpenness * 0.45 + (1 - blinkScore) * 0.55
              : earOpenness;

            smoothValueRef.current = smoothValueRef.current * 0.4 + rawOpenness * 0.6;
            const openness = smoothValueRef.current;
            const confidence = hasBlendshapes ? 0.96 : 0.9;
            lastConfidenceRef.current = confidence;

            const isClosed = openness < timingRef.current.threshold;

            // Draw mirrored MediaPipe eye contours on canvas
            const drawEyeContour = (indices: number[]) => {
              ctx.beginPath();
              indices.forEach((idx, i) => {
                const pt = lm[idx];
                const mx = (1 - pt.x) * w;
                const my = pt.y * h;
                if (i === 0) ctx.moveTo(mx, my);
                else ctx.lineTo(mx, my);
              });
              ctx.closePath();
              ctx.strokeStyle = isClosed ? '#F59E0B' : '#0D9488';
              ctx.lineWidth = 2;
              ctx.stroke();
            };

            drawEyeContour(LEFT_EYE_CONTOUR);
            drawEyeContour(RIGHT_EYE_CONTOUR);

            // Subtle HUD readout in corner
            ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
            ctx.fillRect(12, 12, 224, 26);
            ctx.fillStyle = '#F8FAFC';
            ctx.font = '500 11px "IBM Plex Mono", monospace';
            ctx.fillText(
              `EAR ${avgEAR.toFixed(2)} · Open ${openness.toFixed(2)}`,
              20,
              29
            );

            processBlinkState(openness, now, {
              faceDetected: true,
              ear: avgEAR,
              confidence,
              backend: 'mediapipe',
            });
          } else if (result) {
            // Face lost in frame
            processBlinkState(smoothValueRef.current, now, {
              faceDetected: false,
              ear: 0,
              confidence: 0,
              backend: 'mediapipe',
            });
          }
        } else if (modelStatus === 'fallback') {
          // Local Eye-ROI optical fallback when external .task model is unavailable
          const r = roiRef.current;
          const rx = Math.max(0, Math.floor(r.x * w));
          const ry = Math.max(0, Math.floor(r.y * h));
          const rw = Math.max(16, Math.min(w - rx, Math.floor(r.w * w)));
          const rh = Math.max(12, Math.min(h - ry, Math.floor(r.h * h)));

          const imageData = ctx.getImageData(rx, ry, rw, rh).data;
          let lumSum = 0;
          let edgeSum = 0;
          let pixelCount = 0;

          for (let py = 1; py < rh - 1; py += 2) {
            for (let px = 1; px < rw - 1; px += 2) {
              const idx = (py * rw + px) * 4;
              const upIdx = ((py - 1) * rw + px) * 4;
              const lum =
                (imageData[idx] * 0.299 + imageData[idx + 1] * 0.587 + imageData[idx + 2] * 0.114) /
                255;
              const lumUp =
                (imageData[upIdx] * 0.299 +
                  imageData[upIdx + 1] * 0.587 +
                  imageData[upIdx + 2] * 0.114) /
                255;
              lumSum += lum;
              edgeSum += Math.abs(lum - lumUp);
              pixelCount++;
            }
          }

          const avgIntensity = pixelCount > 0 ? lumSum / pixelCount : 0.5;
          const avgEdge = pixelCount > 0 ? edgeSum / pixelCount : 0.05;
          const rawOpenness = Math.max(
            0,
            Math.min(1, avgIntensity * 0.55 + Math.min(1, avgEdge * 5.2) * 0.45)
          );
          smoothValueRef.current = smoothValueRef.current * 0.5 + rawOpenness * 0.5;
          const openness = smoothValueRef.current;
          const isClosed = openness < timingRef.current.threshold;

          ctx.strokeStyle = isClosed ? '#F59E0B' : '#0D9488';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx, ry, rw, rh);
          ctx.fillStyle = isClosed ? '#D97706' : '#0D9488';
          ctx.fillRect(rx, Math.max(0, ry - 20), 160, 20);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillText(isClosed ? 'Eye ROI: CLOSED' : 'Eye ROI: OPEN', rx + 6, Math.max(14, ry - 6));

          processBlinkState(openness, now, {
            faceDetected: true,
            ear: openness * 0.34,
            confidence: 0.82,
            backend: 'optical-fallback',
          });
        }
      } else {
        // Precision Optical Eye Simulator (Switch / Demo / Camera Standby)
        const targetClosed =
          mode === 'demo'
            ? demoBlinkClosed
            : mode === 'switch'
              ? manualPressClosed
              : false;

        const targetVal = targetClosed ? 0.12 : 0.82 + Math.sin(now * 0.003) * 0.015;
        smoothValueRef.current = smoothValueRef.current * 0.4 + targetVal * 0.6;
        const openness = smoothValueRef.current;

        if (mode === 'switch' || mode === 'demo') {
          processBlinkState(openness, now, {
            faceDetected: true,
            ear: targetClosed ? 0.14 : 0.32,
            confidence: 0.99,
            backend: 'simulator',
          });
        }

        // Clean light-navy healthcare instrument canvas
        ctx.fillStyle = '#0B172A';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 1;
        for (let gx = 40; gx < w; gx += 40) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 40; gy < h; gy += 40) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        const lidRatio = Math.max(0.04, Math.min(1, (openness - 0.1) / 0.72));
        const eyeY = h * 0.48;
        const eyeOffsets = [-94, 94];
        const eyeW = 114;
        const eyeH = 52 * lidRatio;

        eyeOffsets.forEach((dx) => {
          const cx = w / 2 + dx;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx - eyeW / 2, eyeY);
          ctx.quadraticCurveTo(cx, eyeY - eyeH, cx + eyeW / 2, eyeY);
          ctx.quadraticCurveTo(cx, eyeY + eyeH, cx - eyeW / 2, eyeY);
          ctx.closePath();

          ctx.fillStyle = lidRatio < 0.16 ? '#1E293B' : '#F1F5F9';
          ctx.fill();
          ctx.clip();

          if (lidRatio >= 0.16) {
            ctx.beginPath();
            ctx.arc(cx, eyeY, 20, 0, Math.PI * 2);
            ctx.fillStyle = '#0F766E';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(cx, eyeY, 9, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(cx - 6, eyeY - 6, 3, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
          }
          ctx.restore();

          ctx.beginPath();
          ctx.moveTo(cx - eyeW / 2, eyeY);
          ctx.quadraticCurveTo(cx, eyeY - eyeH, cx + eyeW / 2, eyeY);
          ctx.quadraticCurveTo(cx, eyeY + eyeH, cx - eyeW / 2, eyeY);
          ctx.strokeStyle = targetClosed ? '#F59E0B' : '#14B8A6';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        });

        const boxX = w / 2 - 170;
        const boxY = eyeY - 48;
        const boxW = 340;
        const boxH = 96;
        ctx.strokeStyle = targetClosed ? '#F59E0B' : '#2563EB';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = targetClosed ? '#D97706' : '#0D9488';
        ctx.fillRect(boxX, boxY - 22, 196, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '500 11px "IBM Plex Mono", monospace';
        ctx.fillText(
          targetClosed ? 'Simulated Blink: CLOSED' : 'Optical Reticle: OPEN',
          boxX + 8,
          boxY - 7
        );
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);
    return () => {
      running = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [mode, isActive, cameraError, modelStatus, manualPressClosed, demoBlinkClosed, processBlinkState]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRoi || mode !== 'webcam' || modelStatus !== 'fallback') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    onRoiChange({
      ...roi,
      x: Math.max(0.05, Math.min(0.95 - roi.w, nx - roi.w / 2)),
      y: Math.max(0.05, Math.min(0.95 - roi.h, ny - roi.h / 2)),
    });
  };

  return (
    <div className="flex flex-col bg-white dark:bg-slate-900">
      {/* Mode & Camera Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => onModeChange('webcam')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'webcam'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Webcam Landmarker</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('switch')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'switch'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
            <span>Touch / Key Switch</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('demo')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              mode === 'demo'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Demo Sequence</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'demo' ? (
            <button
              type="button"
              onClick={demoActiveText ? onStopDemo : onStartDemo}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                demoActiveText
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-teal-600 text-white hover:bg-teal-700'
              }`}
            >
              {demoActiveText ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{demoActiveText ? `Stop Demo (${demoActiveText})` : 'Play Demo ("HELP")'}</span>
            </button>
          ) : mode === 'webcam' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isActive}
                onClick={onToggleActive}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-700 disabled:opacity-40"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Start Camera</span>
              </button>
              <button
                type="button"
                disabled={!isActive}
                onClick={onToggleActive}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <CameraOff className="h-3.5 w-3.5" />
                <span>Stop Camera</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Live Face & Eye Detection Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5 font-medium">
            {mode === 'webcam' && !isActive ? (
              <span className="text-slate-500 dark:text-slate-400">Face Status: Camera Off</span>
            ) : faceDetectedUI || mode !== 'webcam' ? (
              <span className="flex items-center gap-1.5 text-teal-700 dark:text-teal-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Face Detected</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>Face Not Detected</span>
              </span>
            )}
          </div>

          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            |
          </span>

          <div className="font-medium text-slate-700 dark:text-slate-300">
            Eye State:{' '}
            <span
              className={`font-semibold ${
                eyeStatusUI === 'Blinking'
                  ? 'text-blue-600 dark:text-cyan-400'
                  : eyeStatusUI === 'Closed'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-teal-700 dark:text-teal-400'
              }`}
            >
              {eyeStatusUI}
            </span>
          </div>

          {mode === 'webcam' && isActive && (
            <>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                |
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {modelStatus === 'loading'
                  ? 'Loading MediaPipe Face Landmarker...'
                  : modelStatus === 'ready'
                    ? 'MediaPipe Face Landmarker Active'
                    : 'Optical Eye-ROI Fallback Active'}
              </span>
            </>
          )}
        </div>

        {lastBlinkBanner && (
          <div className="font-mono text-xs font-semibold text-blue-700 dark:text-cyan-300">
            {lastBlinkBanner}
          </div>
        )}
      </div>

      {/* Main Optical Canvas Stage */}
      <div className="relative flex flex-col items-center justify-center bg-slate-950 p-4">
        <video ref={videoRef} playsInline muted className="hidden" />

        <div className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
          <canvas
            ref={canvasRef}
            width={640}
            height={360}
            onPointerDown={() => mode === 'webcam' && setDraggingRoi(true)}
            onPointerUp={() => setDraggingRoi(false)}
            onPointerLeave={() => setDraggingRoi(false)}
            onPointerMove={handleCanvasPointerMove}
            className={`block aspect-video w-full ${
              mode === 'webcam' && modelStatus === 'fallback' ? 'cursor-crosshair' : 'cursor-default'
            }`}
          />

          {/* Face Not Detected Guidance Overlay */}
          {mode === 'webcam' && isActive && !cameraError && modelStatus === 'ready' && !faceDetectedUI && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-lg bg-slate-900/90 px-4 py-2.5 text-center text-xs text-amber-200">
              Face not detected — sit 40–70 cm from the webcam with even front lighting and look toward the screen.
            </div>
          )}

          {/* Camera Error / Standby Overlay */}
          {mode === 'webcam' && (!isActive || cameraError) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/88 p-6 text-center">
              <Camera className="mb-3 h-9 w-9 text-teal-400" />
              <p className="max-w-md text-sm font-medium text-slate-100">
                {cameraError
                  ? cameraError
                  : 'Click Start Camera to activate real-time MediaPipe eye landmark tracking, or test with Touch / Key Switch.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onToggleActive}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-700"
                >
                  {cameraError ? 'Retry Camera' : 'Start Camera'}
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('switch')}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800"
                >
                  Use Touch / Key Switch
                </button>
              </div>
            </div>
          )}

          {/* Live Blink Elapsed Badge inside viewport corner */}
          {liveBlinkMs > 0 && (
            <div className="pointer-events-none absolute right-3 bottom-3 rounded-md bg-slate-950/90 px-3 py-1.5 font-mono text-xs font-semibold text-white tabular-nums">
              {liveBlinkMs >= timing.longMinMs
                ? 'DASH (—)'
                : liveBlinkMs >= timing.shortMinMs
                  ? 'DOT (·)'
                  : 'BLINK'}{' '}
              · {Math.round(liveBlinkMs)} ms
            </div>
          )}
        </div>

        {/* Accessible Touch / Hold Switch Pad */}
        {mode === 'switch' && (
          <div className="mt-4 flex w-full max-w-2xl flex-col gap-2">
            <button
              type="button"
              onPointerDown={() => setManualPressClosed(true)}
              onPointerUp={() => setManualPressClosed(false)}
              onPointerCancel={() => setManualPressClosed(false)}
              onPointerLeave={() => manualPressClosed && setManualPressClosed(false)}
              className={`flex min-h-16 w-full select-none items-center justify-between rounded-xl border px-6 py-4 text-left transition-colors ${
                manualPressClosed
                  ? 'border-amber-400 bg-amber-600 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-100 hover:border-teal-500 hover:bg-slate-800'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">
                  {manualPressClosed
                    ? 'Eye Closure Active — Release to Emit Blink'
                    : 'Press & Hold Here (or Hold B Key) to Simulate Blink'}
                </div>
                <div className="mt-0.5 text-xs text-slate-300">
                  Short blink {timing.shortMinMs}–{timing.shortMaxMs} ms = Dot (·) · Long blink{' '}
                  {timing.longMinMs}–{timing.longMaxMs} ms = Dash (—)
                </div>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {manualPressClosed ? `${Math.round(liveBlinkMs)} ms` : 'READY'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
