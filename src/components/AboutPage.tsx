import React from 'react';

const PROJECT_SECTIONS = [
  {
    title: 'Problem Statement',
    body: 'Individuals living with severe speech impairments, paralysis, ALS, brainstem stroke, or muscular disorders often retain voluntary eye movement even when vocal speech and limb control are lost. Traditional augmentative and alternative communication (AAC) hardware can be expensive, bulky, or dependent on specialized infrared sensors.',
  },
  {
    title: 'Proposed Solution',
    body: 'EyeBlink delivers a zero-hardware, browser-based assistive communication interface using only a standard webcam. Real-time facial landmark tracking monitors Eye Aspect Ratio (EAR) and eyelid closure duration, mapping short blinks to Morse dots (.) and long blinks to dashes (-), translating them into sentences and spoken speech.',
  },
];

const OBJECTIVES = [
  'Provide reliable, non-invasive communication for people with speech and physical disabilities using standard webcams.',
  'Differentiate short (100–400 ms) and long (500–1500 ms) blinks accurately with debouncing and face-loss safeguards.',
  'Offer real-time Morse-to-text decoding with configurable character pause timings, audio cues, and Web Speech synthesis.',
  'Ensure clinical legibility, keyboard accessibility, calibration controls, and local privacy with zero server video uploads.',
];

const TECHNOLOGIES = [
  { name: 'React & JavaScript / TypeScript', role: 'Component architecture and real-time state management' },
  { name: 'Tailwind CSS', role: 'Responsive healthcare UI and high-contrast accessibility mode' },
  { name: 'MediaPipe Face Landmarker', role: '478-point facial landmark tracking, EAR calculation, and eye blendshapes' },
  { name: 'Browser MediaDevices API', role: 'Low-latency webcam frame acquisition directly in Chrome' },
  { name: 'Web Audio & Web Speech APIs', role: 'Short/long Morse feedback tones and natural spoken voice output' },
  { name: 'Browser Local Storage', role: 'Persistent calibration settings and timestamped conversation transcripts' },
];

const APPLICATIONS = [
  'Hospital intensive care and post-operative recovery wards where patients are temporarily intubated.',
  'Home care and rehabilitation support for individuals with ALS, quadriplegia, or locked-in syndrome.',
  'Speech therapy and assistive technology training labs teaching Morse-based AAC input.',
];

const FUTURE_ENHANCEMENTS = [
  'Predictive word completion and personalized phrase banks driven by blink frequency.',
  'Optional cloud caregiver sync so spoken alerts can notify nurses on separate mobile devices.',
  'Multi-language Morse and speech synthesis support for regional languages.',
];

export const AboutPage: React.FC = () => {
  return (
    <section className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-10 border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-semibold tracking-wider text-teal-700 uppercase dark:text-teal-400">
          Project Overview
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 text-balance dark:text-slate-100">
          Eye Blink to Text Conversation Using Morse Code for Assistive Communication
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Designed to empower people with speech and physical disabilities to express needs, compose sentences, and converse independently using natural eye blinks.
        </p>
      </div>

      {/* Problem & Solution */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {PROJECT_SECTIONS.map((sec) => (
          <div
            key={sec.title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {sec.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {sec.body}
            </p>
          </div>
        ))}
      </div>

      {/* Objectives & Technologies */}
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Core Objectives
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            {OBJECTIVES.map((obj, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="mt-0.5 font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                  0{idx + 1}
                </span>
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Technologies Used
          </h2>
          <dl className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {TECHNOLOGIES.map((tech) => (
              <div key={tech.name} className="py-2.5 first:pt-0 last:pb-0">
                <dt className="font-semibold text-slate-900 dark:text-slate-100">{tech.name}</dt>
                <dd className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{tech.role}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Applications & Future Enhancements */}
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Clinical &amp; Daily Applications
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {APPLICATIONS.map((app, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="text-blue-600 dark:text-teal-400">•</span>
                <span>{app}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Future Enhancements
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            {FUTURE_ENHANCEMENTS.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="text-teal-600 dark:text-teal-400">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Local Setup & Vercel Deployment Instructions */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Local Installation &amp; Vercel Deployment Guide
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Run Locally
            </h3>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
{`npm install
npm run dev
# Open http://localhost:3000 in Chrome`}
            </pre>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Deploy to Vercel
            </h3>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
{`npm run build
npx vercel --prod
# Framework Preset: Vite · Output Dir: dist`}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};
