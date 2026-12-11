import React from 'react';
import { ArrowRight, Eye, MessageSquare, Radio, ShieldCheck, Volume2 } from 'lucide-react';

interface LandingPageProps {
  onStartCommunicating: () => void;
  onLearnHowItWorks: () => void;
}

const FEATURES = [
  {
    index: '01',
    title: 'Real-Time Eye Blink Detection',
    description:
      'Uses MediaPipe Face Landmarker in the browser to measure Eye Aspect Ratio (EAR) and eye openness without external hardware sensors.',
    icon: Eye,
  },
  {
    index: '02',
    title: 'Blink-to-Morse Conversion',
    description:
      'Differentiates intentional short blinks (100–400 ms) as dots and long blinks (500–1500 ms) as dashes while filtering natural micro-blinks.',
    icon: Radio,
  },
  {
    index: '03',
    title: 'Morse-to-Text Translation',
    description:
      'Decodes A–Z, digits 0–9, and punctuation in real time with configurable pause detection for smooth character and word separation.',
    icon: MessageSquare,
  },
  {
    index: '04',
    title: 'Text-to-Speech Communication',
    description:
      'Reads completed words and sentences aloud through the browser Web Speech API with play, pause, resume, stop, and speed controls.',
    icon: Volume2,
  },
  {
    index: '05',
    title: 'Accessible and Easy to Use',
    description:
      'Designed for clinical comfort with large touch targets, calibration presets, high-contrast dark mode, and keyboard-accessible controls.',
    icon: ShieldCheck,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartCommunicating,
  onLearnHowItWorks,
}) => {
  return (
    <div className="bg-[#F4F8FC] dark:bg-slate-950">
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-10 px-6 py-14 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase dark:text-teal-400">
              Assistive Communication Technology
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl dark:text-slate-100">
              Your Eyes. Your Voice. Your Communication.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              EyeBlink turns a standard laptop or tablet webcam into an assistive voice. Users with speech or motor impairments communicate naturally by blinking short dots and long dashes in Morse code—translated instantly into readable sentences and spoken speech.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onStartCommunicating}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm whitespace-nowrap shrink-0 transition-colors hover:bg-blue-700"
              >
                <span>Start Communicating</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLearnHowItWorks}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <span>Learn How It Works</span>
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>Runs 100% locally in Chrome</span>
              <span aria-hidden="true">·</span>
              <span>No external blink sensor required</span>
              <span aria-hidden="true">·</span>
              <span>MediaPipe Face Landmarker + Web Speech API</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-72 overflow-hidden rounded-2xl border border-slate-200 bg-blue-50 shadow-sm dark:border-slate-800 dark:bg-slate-800">
              <img
                src="/src/assets/images/eyeblink_hero_illustration_1796899382215.jpg"
                alt="Illustration of a person communicating using eye blinks translated into Morse code on a healthcare screen"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities / Features Grid */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
            Designed for reliable hands-free communication
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every stage from facial landmark tracking to speech synthesis is tuned to reduce fatigue, prevent false triggers, and support daily clinical or home conversations.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            const spanClass = idx < 2 ? 'md:col-span-3' : 'md:col-span-2';
            return (
              <div
                key={feat.index}
                className={`${spanClass} flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {feat.index}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-slate-800 dark:text-teal-400">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {feat.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
