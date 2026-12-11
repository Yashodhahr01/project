import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { AboutPage } from './components/AboutPage';
import {
  CalibrationSettings,
  CommunicatorWorkspace,
} from './components/CommunicatorWorkspace';
import { InputSourceMode } from './components/EyeSensorViewport';
import { ConversationEntry } from './components/HistoryView';
import { HowItWorksPage } from './components/HowItWorksPage';
import { LandingPage } from './components/LandingPage';
import { MorseGuideView } from './components/MorseGuideView';

type ActivePage = 'home' | 'how-it-works' | 'dictionary' | 'translator' | 'about';

const DEFAULT_SETTINGS: CalibrationSettings = {
  threshold: 0.38,
  shortMinMs: 100,
  shortMaxMs: 400,
  longMinMs: 500,
  longMaxMs: 1500,
  debounceMs: 140,
  autoConfirmSec: 1.8,
  autoWordSpaceSec: 0,
  audioEnabled: true,
  autoSpeak: true,
  speechRate: 0.95,
};

const STORAGE_KEYS = {
  history: 'eyeblink_history_v1',
  settings: 'eyeblink_settings_v1',
  theme: 'eyeblink_theme_v1',
};

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [mode, setMode] = useState<InputSourceMode>('webcam');
  const [sensorActive, setSensorActive] = useState(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<CalibrationSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.settings);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [history, setHistory] = useState<ConversationEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.history);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  const handleUpdateSettings = (patch: Partial<CalibrationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleResetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  const handleCommitLog = (
    text: string,
    morseTrace: string,
    source: 'blink' | 'phrase'
  ) => {
    const entry: ConversationEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      morseTrace,
      source,
      createdAt: new Date().toISOString(),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 200));
  };

  const handleDeleteEntry = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleStartCommunicating = () => {
    setActivePage('translator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8FC] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActivePage('home')}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            EyeBlink
          </button>

          {/* Zone 2: 5 Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {(
              [
                { id: 'home', label: 'Home' },
                { id: 'how-it-works', label: 'How It Works' },
                { id: 'dictionary', label: 'Morse Dictionary' },
                { id: 'translator', label: 'Live Translator' },
                { id: 'about', label: 'About' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                className={`border-b-2 py-5 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors ${
                  activePage === item.id
                    ? 'border-blue-600 text-slate-900 dark:border-teal-400 dark:text-slate-100'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleStartCommunicating}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-700"
            >
              Start Communicating
            </button>
          </div>
        </div>
      </header>

      {/* Accessibility High-Contrast Mode & Calibration Summary Ribbon */}
      <div className="border-b border-slate-200/80 bg-white/70 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-2 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
            <span>EyeBlink Assistive System</span>
            <span aria-hidden="true">·</span>
            <span>Dot {settings.shortMinMs}–{settings.shortMaxMs}ms</span>
            <span aria-hidden="true">·</span>
            <span>Dash {settings.longMinMs}–{settings.longMaxMs}ms</span>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? 'Standard Light Mode' : 'High-Contrast Dark Mode'}</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {activePage === 'home' && (
          <LandingPage
            onStartCommunicating={handleStartCommunicating}
            onLearnHowItWorks={() => {
              setActivePage('how-it-works');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activePage === 'how-it-works' && (
          <HowItWorksPage onStartCommunicating={handleStartCommunicating} />
        )}

        {activePage === 'dictionary' && (
          <MorseGuideView audioEnabled={settings.audioEnabled} />
        )}

        {activePage === 'translator' && (
          <CommunicatorWorkspace
            mode={mode}
            onModeChange={setMode}
            isActive={sensorActive}
            onSetActive={setSensorActive}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={handleResetSettings}
            history={history}
            onCommitLog={handleCommitLog}
            onDeleteLog={handleDeleteEntry}
            onClearLogs={handleClearHistory}
          />
        )}

        {activePage === 'about' && <AboutPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>EyeBlink – Eye Blink to Text Conversation Using Morse Code</span>
          <span>All webcam facial landmark processing runs locally in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
