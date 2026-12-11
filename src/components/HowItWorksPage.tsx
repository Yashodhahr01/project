import React, { useState } from 'react';
import { ArrowRight, Camera, Cpu, Eye, MessageSquare, Radio, Type, Volume2 } from 'lucide-react';

interface HowItWorksPageProps {
  onStartCommunicating: () => void;
}

const WORKFLOW_STEPS = [
  {
    step: 1,
    title: 'User sits in front of the webcam',
    detail:
      'Position yourself comfortably 40–70 cm from a standard laptop or desktop webcam in balanced room lighting. No wearable electrodes or external sensors are needed.',
    sampleInput: '640×480 @ 30fps Video Stream',
    sampleOutput: 'Live Mirrored Frame',
    icon: Camera,
  },
  {
    step: 2,
    title: 'System detects the face and eyes',
    detail:
      'MediaPipe Face Landmarker locates 478 facial landmarks in real time and isolates the upper and lower eyelid points to compute the Eye Aspect Ratio (EAR).',
    sampleInput: 'Eye Landmark Indices',
    sampleOutput: 'Face Detected · EAR 0.31 (Open)',
    icon: Eye,
  },
  {
    step: 3,
    title: 'User performs short or long blinks',
    detail:
      'A natural quick blink (100–400 ms) registers as a short blink, while holding the eyes gently closed for 500–1500 ms registers as a long blink. Micro-flickers below 100 ms are debounced.',
    sampleInput: 'Closed Duration: 220 ms / 740 ms',
    sampleOutput: 'Short Blink / Long Blink',
    icon: Cpu,
  },
  {
    step: 4,
    title: 'Blinks are converted into dots and dashes',
    detail:
      'Each short blink appends a dot (.) and plays a crisp high tone; each long blink appends a dash (-) and plays a lower tone for instant audio confirmation.',
    sampleInput: 'Blink Sequence Stream',
    sampleOutput: '.... (Dot Dot Dot Dot)',
    icon: Radio,
  },
  {
    step: 5,
    title: 'Morse sequences are translated into characters',
    detail:
      'After a configurable pause (e.g., 1.8 seconds), or when pressing Spacebar, the active dot/dash buffer is matched against the International Morse dictionary.',
    sampleInput: '.... → H  |  .. → I',
    sampleOutput: 'Decoded Letter: "H"',
    icon: Type,
  },
  {
    step: 6,
    title: 'Characters are combined into meaningful sentences',
    detail:
      'Decoded letters append smoothly into the live conversation panel with word spacing, undo/delete controls, and saved timestamped history.',
    sampleInput: 'Letter Buffer + Word Spaces',
    sampleOutput: '"HELLO I NEED WATER"',
    icon: MessageSquare,
  },
  {
    step: 7,
    title: 'The final message can be spoken using text-to-speech',
    detail:
      'The browser Web Speech API reads the completed sentence aloud to caregivers or family members with adjustable speaking rate, pause, resume, and stop controls.',
    sampleInput: 'Message String + Speech Rate',
    sampleOutput: 'Spoken Voice Output',
    icon: Volume2,
  },
];

export const HowItWorksPage: React.FC<HowItWorksPageProps> = ({ onStartCommunicating }) => {
  const [selectedStep, setSelectedStep] = useState(1);
  const current = WORKFLOW_STEPS.find((s) => s.step === selectedStep) ?? WORKFLOW_STEPS[0];

  return (
    <section className="mx-auto max-w-6xl px-6 py-12">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase dark:text-teal-400">
            Interactive System Workflow
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            How EyeBlink Translates Blinks into Speech
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Explore the seven-stage optical pipeline from live webcam capture to spoken assistive communication. Select any stage below to inspect its input and output.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartCommunicating}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-700"
        >
          <span>Try Live Translator</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Interactive Workflow Pipeline Diagram */}
      <div className="mb-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            const active = item.step === selectedStep;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setSelectedStep(item.step)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/80 dark:border-teal-400 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-[#F8FBFF] hover:border-teal-300 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`font-mono text-xs font-bold ${
                      active
                        ? 'text-blue-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    0{item.step}
                  </span>
                  <Icon
                    className={`h-4 w-4 ${
                      active
                        ? 'text-blue-600 dark:text-teal-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                </div>
                <span className="mt-2.5 text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Step Detail Inspection Panel */}
        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 lg:grid-cols-12 dark:border-slate-800">
          <div className="lg:col-span-7">
            <div className="text-xs font-semibold tracking-wider text-teal-700 uppercase dark:text-teal-400">
              Step {current.step} of 7
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
              {current.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {current.detail}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Stage Input
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {current.sampleInput}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Stage Output
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                {current.sampleOutput}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Complete Step-by-Step List */}
      <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {WORKFLOW_STEPS.map((item) => (
          <div key={item.step} className="grid grid-cols-1 gap-3 p-5 md:grid-cols-12 md:items-center">
            <div className="flex items-center gap-3 md:col-span-5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 font-mono text-xs font-bold text-blue-700 dark:bg-slate-800 dark:text-teal-400">
                {item.step}
              </span>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </h3>
            </div>
            <p className="text-sm text-slate-600 md:col-span-7 dark:text-slate-300">
              {item.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
