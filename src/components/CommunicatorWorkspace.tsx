import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Delete,
  Download,
  Pause,
  Play,
  RotateCcw,
  Send,
  Space,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  ASSISTIVE_PHRASES,
  CHAR_TO_MORSE,
  decodeMorseSequence,
  formatMorseSymbols,
  getMorseCandidates,
} from '../data/morse';
import {
  pauseSpeech,
  playConfirmChime,
  playDashBeep,
  playDotBeep,
  playErrorTone,
  resumeSpeech,
  speakAloud,
  stopSpeech,
} from '../utils/audio';
import {
  BlinkTimingConfig,
  EngineBackend,
  EyeROI,
  EyeSensorViewport,
  EyeVisualStatus,
  InputSourceMode,
} from './EyeSensorViewport';
import { SignalOscilloscope, SignalSample } from './SignalOscilloscope';
import { ConversationEntry } from './HistoryView';

export interface CalibrationSettings {
  threshold: number;
  shortMinMs: number;
  shortMaxMs: number;
  longMinMs: number;
  longMaxMs: number;
  debounceMs: number;
  autoConfirmSec: number; // 0 = manual spacebar only
  autoWordSpaceSec: number; // 0 = off
  audioEnabled: boolean;
  autoSpeak: boolean;
  speechRate: number;
}

interface CommunicatorWorkspaceProps {
  mode: InputSourceMode;
  onModeChange: (mode: InputSourceMode) => void;
  isActive: boolean;
  onSetActive: (active: boolean) => void;
  settings: CalibrationSettings;
  onUpdateSettings: (patch: Partial<CalibrationSettings>) => void;
  onResetSettings: () => void;
  history: ConversationEntry[];
  onCommitLog: (text: string, morseTrace: string, source: 'blink' | 'phrase') => void;
  onDeleteLog: (id: string) => void;
  onClearLogs: () => void;
}

const MAX_SAMPLES = 150;
const ONBOARDING_STORAGE_KEY = 'eyeblink_onboarding_dismissed_v1';

export const CommunicatorWorkspace: React.FC<CommunicatorWorkspaceProps> = ({
  mode,
  onModeChange,
  isActive,
  onSetActive,
  settings,
  onUpdateSettings,
  onResetSettings,
  history,
  onCommitLog,
  onDeleteLog,
  onClearLogs,
}) => {
  const [morseBuffer, setMorseBuffer] = useState('');
  const [decodedText, setDecodedText] = useState('');
  const [morseTrace, setMorseTrace] = useState<string[]>([]);
  const [lastBlinkBanner, setLastBlinkBanner] = useState<string | null>(null);
  const [lastDetectedInfo, setLastDetectedInfo] = useState('Awaiting first blink');

  const [showGuideBanner, setShowGuideBanner] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const [roi, setRoi] = useState<EyeROI>({ x: 0.31, y: 0.35, w: 0.38, h: 0.16 });
  const [samples, setSamples] = useState<SignalSample[]>([]);
  const [currentOpenness, setCurrentOpenness] = useState(0.8);
  const [currentEar, setCurrentEar] = useState(0.31);
  const [confidence, setConfidence] = useState(0.95);
  const [isBlinkClosed, setIsBlinkClosed] = useState(false);
  const [blinkElapsedMs, setBlinkElapsedMs] = useState(0);
  const blinkClosedStartRef = useRef<number | null>(null);

  // Speech state
  const [speechState, setSpeechState] = useState<'idle' | 'speaking' | 'paused'>('idle');

  // Calibration capture
  const [calibratingState, setCalibratingState] = useState<'idle' | 'open' | 'closed'>('idle');
  const [openBaseline, setOpenBaseline] = useState<number | null>(null);
  const [closedBaseline, setClosedBaseline] = useState<number | null>(null);
  const calibrationSamplesRef = useRef<number[]>([]);

  // Demo sequence runner
  const [demoActiveText, setDemoActiveText] = useState<string | null>(null);
  const [demoBlinkClosed, setDemoBlinkClosed] = useState(false);
  const demoTimersRef = useRef<number[]>([]);

  const autoConfirmTimerRef = useRef<number | null>(null);
  const autoSpaceTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const dismissGuideBanner = () => {
    setShowGuideBanner(false);
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore storage error
    }
  };

  const confirmCurrentLetter = useCallback(
    (sourceBuffer?: string) => {
      const seq = sourceBuffer ?? morseBuffer;
      if (!seq) return;
      const letter = decodeMorseSequence(seq);
      if (letter) {
        setDecodedText((prev) => prev + letter);
        setMorseTrace((prev) => [...prev, seq]);
        setLastDetectedInfo(`Decoded "${letter}" from ${formatMorseSymbols(seq)}`);
        playConfirmChime(settings.audioEnabled);
      } else {
        setDecodedText((prev) => prev + '?');
        setMorseTrace((prev) => [...prev, seq]);
        setLastDetectedInfo(`Unrecognized pattern ${formatMorseSymbols(seq)}`);
        playErrorTone(settings.audioEnabled);
      }
      setMorseBuffer('');
    },
    [morseBuffer, settings.audioEnabled]
  );

  const handleSpeakText = useCallback(
    (textToSpeak: string) => {
      if (!textToSpeak.trim()) return;
      const started = speakAloud(textToSpeak, settings.speechRate, {
        onStart: () => setSpeechState('speaking'),
        onEnd: () => setSpeechState('idle'),
      });
      if (!started) {
        setLastDetectedInfo('Speech synthesis is unavailable in this browser.');
      }
    },
    [settings.speechRate]
  );

  const handleSendMessage = useCallback(() => {
    const pendingLetter = morseBuffer ? decodeMorseSequence(morseBuffer) ?? '?' : '';
    const fullText = (decodedText + pendingLetter).trim();
    if (!fullText) return;

    const traceString = [...morseTrace, ...(morseBuffer ? [morseBuffer] : [])].join(' ');
    onCommitLog(fullText, traceString, 'blink');

    if (settings.autoSpeak) {
      handleSpeakText(fullText);
    }

    setLastDetectedInfo(`Message sent: "${fullText}"`);
    setDecodedText('');
    setMorseBuffer('');
    setMorseTrace([]);
  }, [decodedText, handleSpeakText, morseBuffer, morseTrace, onCommitLog, settings.autoSpeak]);

  const handleDeleteLastChar = useCallback(() => {
    if (decodedText.length > 0) {
      setDecodedText((prev) => prev.slice(0, -1));
      setMorseTrace((prev) => prev.slice(0, -1));
      setLastDetectedInfo('Deleted last character');
    }
  }, [decodedText]);

  const handleUndoLastSymbol = useCallback(() => {
    if (morseBuffer.length > 0) {
      setMorseBuffer((prev) => prev.slice(0, -1));
      setLastDetectedInfo('Removed last Morse symbol');
    } else if (decodedText.length > 0) {
      handleDeleteLastChar();
    }
  }, [decodedText.length, handleDeleteLastChar, morseBuffer.length]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (morseBuffer) {
          confirmCurrentLetter();
        } else if (decodedText && !decodedText.endsWith(' ')) {
          setDecodedText((prev) => prev + ' ');
        }
      } else if (e.code === 'Enter') {
        e.preventDefault();
        handleSendMessage();
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        handleUndoLastSymbol();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onSetActive(false);
        setLastDetectedInfo('Camera tracking paused');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmCurrentLetter,
    decodedText,
    handleSendMessage,
    handleUndoLastSymbol,
    morseBuffer,
    onSetActive,
  ]);

  // Auto-confirm character pause timer
  useEffect(() => {
    if (autoConfirmTimerRef.current !== null) {
      window.clearTimeout(autoConfirmTimerRef.current);
      autoConfirmTimerRef.current = null;
    }

    if (settings.autoConfirmSec > 0 && morseBuffer.length > 0 && !isBlinkClosed) {
      autoConfirmTimerRef.current = window.setTimeout(() => {
        confirmCurrentLetter();
      }, settings.autoConfirmSec * 1000);
    }

    return () => {
      if (autoConfirmTimerRef.current !== null) {
        window.clearTimeout(autoConfirmTimerRef.current);
      }
    };
  }, [confirmCurrentLetter, isBlinkClosed, morseBuffer, settings.autoConfirmSec]);

  // Auto word space pause timer
  useEffect(() => {
    if (autoSpaceTimerRef.current !== null) {
      window.clearTimeout(autoSpaceTimerRef.current);
      autoSpaceTimerRef.current = null;
    }

    if (
      settings.autoWordSpaceSec > 0 &&
      morseBuffer.length === 0 &&
      decodedText.length > 0 &&
      !decodedText.endsWith(' ') &&
      !isBlinkClosed
    ) {
      autoSpaceTimerRef.current = window.setTimeout(() => {
        setDecodedText((prev) => (prev.endsWith(' ') ? prev : prev + ' '));
        setLastDetectedInfo('Added automatic word space');
      }, settings.autoWordSpaceSec * 1000);
    }

    return () => {
      if (autoSpaceTimerRef.current !== null) {
        window.clearTimeout(autoSpaceTimerRef.current);
      }
    };
  }, [decodedText, isBlinkClosed, morseBuffer.length, settings.autoWordSpaceSec]);

  const handleSignalFrame = useCallback(
    (
      openness: number,
      closed: boolean,
      meta: {
        faceDetected: boolean;
        eyeStatus: EyeVisualStatus;
        ear: number;
        confidence: number;
        backend: EngineBackend;
      }
    ) => {
      const now = performance.now();
      setCurrentOpenness(openness);
      setCurrentEar(meta.ear);
      setConfidence(meta.confidence);
      setIsBlinkClosed(closed);

      if (closed) {
        if (blinkClosedStartRef.current === null) {
          blinkClosedStartRef.current = now;
        }
        setBlinkElapsedMs(now - blinkClosedStartRef.current);
      } else {
        blinkClosedStartRef.current = null;
        setBlinkElapsedMs(0);
      }

      setSamples((prev) => {
        const next = [...prev, { t: now, value: openness, closed }];
        return next.length > MAX_SAMPLES ? next.slice(next.length - MAX_SAMPLES) : next;
      });
    },
    []
  );

  const handleBlinkCompleted = useCallback(
    (durationMs: number, blinkConfidence: number) => {
      // Short blink: 100–400 ms => Dot (.), Long blink: 500–1500 ms => Dash (-)
      // Any blink between shortMaxMs and longMinMs uses midpoint classification so intentional blinks aren't lost
      const midpoint = (settings.shortMaxMs + settings.longMinMs) / 2;
      const isDot = durationMs <= midpoint;
      const symbol = isDot ? '.' : '-';

      if (isDot) {
        playDotBeep(settings.audioEnabled);
      } else {
        playDashBeep(settings.audioEnabled);
      }

      setMorseBuffer((prev) => prev + symbol);
      const label = isDot
        ? `Blink detected → . (${Math.round(durationMs)} ms)`
        : `Long blink detected → - (${Math.round(durationMs)} ms)`;
      setLastBlinkBanner(label);
      setLastDetectedInfo(`${label} · Confidence ${Math.round(blinkConfidence * 100)}%`);

      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        setLastBlinkBanner(null);
      }, 2200);
    },
    [settings.audioEnabled, settings.longMinMs, settings.shortMaxMs]
  );

  const handleCalibrationSample = useCallback((openness: number) => {
    calibrationSamplesRef.current.push(openness);
  }, []);

  const startBaselineCapture = (phase: 'open' | 'closed') => {
    if (!isActive && mode === 'webcam') {
      onSetActive(true);
    }
    calibrationSamplesRef.current = [];
    setCalibratingState(phase);
    setLastDetectedInfo(
      phase === 'open'
        ? 'Sampling open eyes for 1.5s — look comfortably ahead...'
        : 'Sampling closed eyes for 1.5s — keep eyes gently closed...'
    );

    window.setTimeout(() => {
      const collected = calibrationSamplesRef.current;
      setCalibratingState('idle');
      if (collected.length === 0) {
        setLastDetectedInfo('No video frames captured during calibration.');
        return;
      }
      const avg = collected.reduce((sum, v) => sum + v, 0) / collected.length;
      if (phase === 'open') {
        setOpenBaseline(avg);
        if (closedBaseline !== null) {
          const mid = Number(((avg + closedBaseline) / 2).toFixed(2));
          onUpdateSettings({ threshold: Math.max(0.15, Math.min(0.8, mid)) });
          setLastDetectedInfo(`Threshold calibrated to ${mid.toFixed(2)}`);
        } else {
          setLastDetectedInfo(`Open-eye baseline saved (${avg.toFixed(2)})`);
        }
      } else {
        setClosedBaseline(avg);
        if (openBaseline !== null) {
          const mid = Number(((openBaseline + avg) / 2).toFixed(2));
          onUpdateSettings({ threshold: Math.max(0.15, Math.min(0.8, mid)) });
          setLastDetectedInfo(`Threshold calibrated to ${mid.toFixed(2)}`);
        } else {
          setLastDetectedInfo(`Closed-eye baseline saved (${avg.toFixed(2)})`);
        }
      }
    }, 1500);
  };

  // Demo sequence ("HELP")
  const stopDemo = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    setDemoActiveText(null);
    setDemoBlinkClosed(false);
  }, []);

  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const startDemo = useCallback(() => {
    stopDemo();
    const word = 'HELP';
    setDemoActiveText(word);
    setMorseBuffer('');
    setDecodedText('');
    setMorseTrace([]);
    setLastDetectedInfo(`Running automated blink demo for "${word}"`);

    let t = 250;
    const timers: number[] = [];

    Array.from(word).forEach((letter) => {
      const code = CHAR_TO_MORSE[letter] || '';
      Array.from(code).forEach((sym) => {
        const holdMs = sym === '.' ? 200 : 620;
        timers.push(window.setTimeout(() => setDemoBlinkClosed(true), t));
        t += holdMs;
        timers.push(window.setTimeout(() => setDemoBlinkClosed(false), t));
        t += 240;
      });
      t += 260;
      timers.push(
        window.setTimeout(() => {
          setMorseBuffer((current) => {
            if (!current) return '';
            const ch = decodeMorseSequence(current) ?? '?';
            setDecodedText((prev) => prev + ch);
            setMorseTrace((prev) => [...prev, current]);
            playConfirmChime(settings.audioEnabled);
            return '';
          });
        }, t)
      );
      t += 280;
    });

    timers.push(
      window.setTimeout(() => {
        setDemoActiveText(null);
        setLastDetectedInfo(`Demo completed: "${word}"`);
        if (settings.autoSpeak) {
          handleSpeakText(word);
        }
      }, t + 140)
    );

    demoTimersRef.current = timers;
  }, [handleSpeakText, settings.audioEnabled, settings.autoSpeak, stopDemo]);

  const handleQuickPhrase = (phraseText: string, morseHint: string) => {
    onCommitLog(phraseText, morseHint, 'phrase');
    handleSpeakText(phraseText);
    setLastDetectedInfo(`Spoke quick phrase "${phraseText}"`);
  };

  const handleExportTranscript = () => {
    const content = history
      .map(
        (e) =>
          `[${new Date(e.createdAt).toLocaleString()}] (${e.source === 'blink' ? 'Eye Blink' : 'Quick Phrase'}) ${e.text}${
            e.morseTrace ? ` | Morse: ${e.morseTrace}` : ''
          }`
      )
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eyeblink-conversation-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const timingConfig: BlinkTimingConfig = {
    threshold: settings.threshold,
    shortMinMs: settings.shortMinMs,
    shortMaxMs: settings.shortMaxMs,
    longMinMs: settings.longMinMs,
    longMaxMs: settings.longMaxMs,
    debounceMs: settings.debounceMs,
  };

  const liveCandidate = decodeMorseSequence(morseBuffer);
  const candidateMatches = getMorseCandidates(morseBuffer);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* First-Time Usage Instructions Banner */}
      {showGuideBanner && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/80 px-5 py-4 dark:border-teal-800 dark:bg-slate-900">
          <div className="max-w-4xl">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              First-Time Guide: How to Communicate with Eye Blinks
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              1. Click <strong>Start Camera</strong> and allow webcam permission when Chrome prompts. 2. Perform a <strong>short blink ({settings.shortMinMs}–{settings.shortMaxMs} ms)</strong> for a dot (·) or a <strong>long blink ({settings.longMinMs}–{settings.longMaxMs} ms)</strong> for a dash (—). 3. Pause briefly ({settings.autoConfirmSec > 0 ? `${settings.autoConfirmSec}s` : 'or press Space'}) to convert the sequence into a letter. No webcam right now? Switch to <strong>Touch / Key Switch</strong> or <strong>Demo Sequence</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={dismissGuideBanner}
            aria-label="Dismiss first-time guide"
            className="flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            <span>Got it</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Control & Calibration Column */}
        <aside className="space-y-5 lg:col-span-4 xl:col-span-3">
          {/* Calibration & Blink Timing Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Blink Calibration
              </h2>
              <button
                type="button"
                onClick={onResetSettings}
                className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Blink Sensitivity (EAR Openness Threshold) */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sensitivity-slider" className="font-medium text-slate-700 dark:text-slate-200">
                    Blink Sensitivity
                  </label>
                  <span className="font-mono font-semibold text-blue-700 tabular-nums dark:text-teal-400">
                    {settings.threshold.toFixed(2)}
                  </span>
                </div>
                <input
                  id="sensitivity-slider"
                  type="range"
                  min={0.15}
                  max={0.8}
                  step={0.01}
                  value={settings.threshold}
                  onChange={(e) => onUpdateSettings({ threshold: parseFloat(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-600 dark:accent-teal-400"
                />
              </div>

              {/* Short Blink Max (Dot) */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="short-max-slider" className="font-medium text-slate-700 dark:text-slate-200">
                    Short Blink Max (Dot ·)
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {settings.shortMinMs}–{settings.shortMaxMs} ms
                  </span>
                </div>
                <input
                  id="short-max-slider"
                  type="range"
                  min={250}
                  max={480}
                  step={10}
                  value={settings.shortMaxMs}
                  onChange={(e) => {
                    const nextMax = parseInt(e.target.value, 10);
                    onUpdateSettings({
                      shortMaxMs: nextMax,
                      longMinMs: Math.max(settings.longMinMs, nextMax + 50),
                    });
                  }}
                  className="mt-1.5 w-full accent-teal-600 dark:accent-teal-400"
                />
              </div>

              {/* Long Blink Min (Dash) */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="long-min-slider" className="font-medium text-slate-700 dark:text-slate-200">
                    Long Blink Range (Dash —)
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {settings.longMinMs}–{settings.longMaxMs} ms
                  </span>
                </div>
                <input
                  id="long-min-slider"
                  type="range"
                  min={450}
                  max={850}
                  step={25}
                  value={settings.longMinMs}
                  onChange={(e) => {
                    const nextMin = parseInt(e.target.value, 10);
                    onUpdateSettings({
                      longMinMs: nextMin,
                      shortMaxMs: Math.min(settings.shortMaxMs, nextMin - 50),
                    });
                  }}
                  className="mt-1.5 w-full accent-amber-500"
                />
              </div>

              {/* Character Pause Timeout */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Character Pause Timeout
                </label>
                <div className="mt-2 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {[
                    { label: 'Manual', value: 0 },
                    { label: '1.2s', value: 1.2 },
                    { label: '1.8s', value: 1.8 },
                    { label: '2.5s', value: 2.5 },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ autoConfirmSec: opt.value })}
                      className={`rounded-lg py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        settings.autoConfirmSec === opt.value
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Word Space Pause */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Auto Word Space Pause
                </label>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {[
                    { label: 'Off', value: 0 },
                    { label: '3.0s', value: 3.0 },
                    { label: '4.0s', value: 4.0 },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ autoWordSpaceSec: opt.value })}
                      className={`rounded-lg py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        settings.autoWordSpaceSec === opt.value
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Individual User Calibration Buttons */}
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                User Baseline Calibration
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={calibratingState !== 'idle'}
                  onClick={() => startBaselineCapture('open')}
                  className="rounded-lg border border-slate-200 bg-[#F8FBFF] px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {calibratingState === 'open' ? 'Sampling...' : 'Sample Open'}
                </button>
                <button
                  type="button"
                  disabled={calibratingState !== 'idle'}
                  onClick={() => startBaselineCapture('closed')}
                  className="rounded-lg border border-slate-200 bg-[#F8FBFF] px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  {calibratingState === 'closed' ? 'Sampling...' : 'Sample Closed'}
                </button>
              </div>
              {(openBaseline !== null || closedBaseline !== null) && (
                <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  <span>Open: {openBaseline !== null ? openBaseline.toFixed(2) : '—'}</span>
                  <span>Closed: {closedBaseline !== null ? closedBaseline.toFixed(2) : '—'}</span>
                </div>
              )}
            </div>
          </div>

          {/* Text-to-Speech & Audio Controls Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Text-to-Speech &amp; Audio
            </h2>

            <div className="mt-4 space-y-3">
              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <span>Morse Beep Feedback</span>
                <input
                  type="checkbox"
                  checked={settings.audioEnabled}
                  onChange={(e) => onUpdateSettings({ audioEnabled: e.target.checked })}
                  className="h-4 w-4 rounded accent-blue-600 dark:accent-teal-400"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <span>Auto-Speak on Send</span>
                <input
                  type="checkbox"
                  checked={settings.autoSpeak}
                  onChange={(e) => onUpdateSettings({ autoSpeak: e.target.checked })}
                  className="h-4 w-4 rounded accent-blue-600 dark:accent-teal-400"
                />
              </label>

              <div className="pt-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="speech-rate-slider" className="font-medium text-slate-700 dark:text-slate-200">
                    Speech Speed
                  </label>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {settings.speechRate.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="speech-rate-slider"
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={settings.speechRate}
                  onChange={(e) => onUpdateSettings({ speechRate: parseFloat(e.target.value) })}
                  className="mt-1.5 w-full accent-blue-600 dark:accent-teal-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  disabled={!decodedText.trim() && history.length === 0}
                  onClick={() =>
                    handleSpeakText(decodedText.trim() || history[0]?.text || '')
                  }
                  className="flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  disabled={speechState === 'idle'}
                  onClick={() => {
                    if (speechState === 'paused') {
                      resumeSpeech();
                      setSpeechState('speaking');
                    } else {
                      pauseSpeech();
                      setSpeechState('paused');
                    }
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {speechState === 'paused' ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={speechState === 'idle'}
                  onClick={() => {
                    stopSpeech();
                    setSpeechState('idle');
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop</span>
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Optical Stage, Morse Decoder, & Live Conversation */}
        <div className="space-y-6 lg:col-span-8 xl:col-span-9">
          {/* Webcam & Signal Oscilloscope Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <EyeSensorViewport
              mode={mode}
              onModeChange={(nextMode) => {
                stopDemo();
                onModeChange(nextMode);
              }}
              isActive={isActive}
              onToggleActive={() => onSetActive(!isActive)}
              timing={timingConfig}
              roi={roi}
              onRoiChange={setRoi}
              onSignalFrame={handleSignalFrame}
              onBlinkCompleted={handleBlinkCompleted}
              onCalibrationSample={handleCalibrationSample}
              calibratingState={calibratingState}
              demoActiveText={demoActiveText}
              onStartDemo={startDemo}
              onStopDemo={stopDemo}
              demoBlinkClosed={demoBlinkClosed}
              lastBlinkBanner={lastBlinkBanner}
            />

            <SignalOscilloscope
              samples={samples}
              threshold={settings.threshold}
              currentValue={currentOpenness}
              currentEar={currentEar}
              confidence={confidence}
              isBlinkActive={isBlinkClosed}
              blinkElapsedMs={blinkElapsedMs}
              shortMaxMs={settings.shortMaxMs}
              longMinMs={settings.longMinMs}
              longMaxMs={settings.longMaxMs}
              isRunning={isActive || mode !== 'webcam'}
            />
          </div>

          {/* C. Morse Code Display & D/E. Live Text Conversation Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {lastDetectedInfo}
              </span>
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span>Confidence {Math.round(confidence * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>
                  {settings.autoConfirmSec > 0
                    ? `Char Pause ${settings.autoConfirmSec.toFixed(1)}s`
                    : 'Manual Confirm (Space)'}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
              {/* Morse Sequence Display */}
              <div className="rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 md:col-span-5 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    Current Morse Sequence
                  </span>
                  {morseBuffer && (
                    <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                      {liveCandidate ? `→ ${liveCandidate}` : 'Unknown'}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex min-h-10 items-center justify-between gap-2">
                  <span className="font-mono text-3xl font-bold tracking-widest text-slate-900 dark:text-slate-100">
                    {morseBuffer ? formatMorseSymbols(morseBuffer) : '· —'}
                  </span>
                  {!morseBuffer && (
                    <span className="text-xs text-slate-400">Waiting for blink</span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!morseBuffer}
                    onClick={handleUndoLastSymbol}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Undo Last Symbol
                  </button>
                  <button
                    type="button"
                    disabled={!morseBuffer}
                    onClick={() => setMorseBuffer('')}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Clear Sequence
                  </button>
                </div>

                {candidateMatches.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    {candidateMatches.map((m) => (
                      <button
                        key={m.char}
                        type="button"
                        onClick={() => confirmCurrentLetter(m.code)}
                        className="rounded bg-white px-2 py-0.5 font-mono font-medium hover:text-blue-600 dark:bg-slate-900 dark:hover:text-teal-400"
                      >
                        {m.char} ({formatMorseSymbols(m.code)})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Live Decoded Message Composition */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 md:col-span-7 dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      Live Text Conversation
                    </span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {decodedText.length} chars
                    </span>
                  </div>
                  <p className="mt-2 min-h-12 break-words text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
                    {decodedText || (
                      <span className="text-lg font-normal text-slate-400">
                        Your decoded sentences will appear here...
                      </span>
                    )}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!morseBuffer}
                    onClick={() => confirmCurrentLetter()}
                    className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-teal-700 disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Confirm Letter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecodedText((prev) => prev + ' ')}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Space className="h-3.5 w-3.5" />
                    <span>Add Space</span>
                  </button>
                  <button
                    type="button"
                    disabled={!decodedText}
                    onClick={handleDeleteLastChar}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Delete className="h-3.5 w-3.5" />
                    <span>Delete Char</span>
                  </button>
                  <button
                    type="button"
                    disabled={!decodedText && !morseBuffer}
                    onClick={() => {
                      setDecodedText('');
                      setMorseBuffer('');
                      setMorseTrace([]);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Clear Message
                  </button>
                  <button
                    type="button"
                    disabled={!decodedText.trim() && !morseBuffer}
                    onClick={handleSendMessage}
                    className="ml-auto flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-blue-700 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Message</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Assistive Phrases & Timestamped Conversation History */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Quick Assistive Phrases
                </h2>
                <span className="text-xs text-slate-400">One-tap voice output</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-2">
                {ASSISTIVE_PHRASES.map((phrase) => (
                  <button
                    key={phrase.id}
                    type="button"
                    onClick={() => handleQuickPhrase(phrase.text, phrase.morseHint)}
                    className={`flex flex-col items-start justify-between rounded-xl border px-3.5 py-3 text-left transition-colors ${
                      phrase.priority === 'urgent'
                        ? 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 dark:border-amber-900/60 dark:bg-amber-950/20'
                        : 'border-slate-200 bg-[#F8FBFF] hover:bg-blue-50/70 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {phrase.text}
                    </span>
                    <span className="mt-1 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {formatMorseSymbols(phrase.morseHint)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Conversation History ({history.length})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={history.length === 0}
                    onClick={handleExportTranscript}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3 w-3" />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    disabled={history.length === 0}
                    onClick={onClearLogs}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-slate-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {history.length === 0 ? (
                <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No messages sent yet. Compose text with eye blinks or tap a quick phrase to save it here.
                </p>
              ) : (
                <ul className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {history.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            {new Date(item.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.source === 'blink' ? 'Eye Blink' : 'Quick Phrase'}</span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.text}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSpeakText(item.text)}
                          aria-label={`Speak ${item.text}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLog(item.id)}
                          aria-label={`Delete ${item.text}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
