import React, { useEffect, useRef, useState } from 'react';
import { Search, Volume2 } from 'lucide-react';
import { CHAR_TO_MORSE, formatMorseSymbols, MORSE_ENTRIES, MorseEntry } from '../data/morse';
import { playMorseCodeAudio } from '../utils/audio';

interface MorseGuideViewProps {
  audioEnabled: boolean;
}

export const MorseGuideView: React.FC<MorseGuideViewProps> = ({ audioEnabled }) => {
  const [filter, setFilter] = useState<'all' | 'letter' | 'number' | 'punctuation'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingChar, setPlayingChar] = useState<string | null>(null);
  const [activeSymbolIdx, setActiveSymbolIdx] = useState<number>(-1);
  const [practiceText, setPracticeText] = useState('HELLO');
  const stopAudioRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopAudioRef.current?.();
    };
  }, []);

  const normalizedQuery = searchQuery.trim().toUpperCase();

  const filtered = MORSE_ENTRIES.filter((entry) => {
    const matchesCat = filter === 'all' || entry.category === filter;
    if (!matchesCat) return false;
    if (!normalizedQuery) return true;
    const rawCode = normalizedQuery.replace(/·/g, '.').replace(/—/g, '-');
    return (
      entry.char.includes(normalizedQuery) ||
      entry.example.toUpperCase().includes(normalizedQuery) ||
      entry.code.includes(rawCode)
    );
  });

  const handlePlayEntry = (entry: MorseEntry) => {
    stopAudioRef.current?.();
    setPlayingChar(entry.char);
    stopAudioRef.current = playMorseCodeAudio(entry.code, audioEnabled || true, (idx) => {
      setActiveSymbolIdx(idx);
      if (idx === -1) {
        setPlayingChar(null);
      }
    });
  };

  const practiceTokens = practiceText
    .toUpperCase()
    .split('')
    .map((ch) => ({
      char: ch,
      code: ch === ' ' ? '/' : CHAR_TO_MORSE[ch] ?? '',
    }))
    .filter((t) => t.code !== '');

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Morse Code Dictionary
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Search by character or dot/dash pattern, inspect example words, and tap any card to hear its short-dot and long-dash audio cadence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search letter (A) or Morse (.-)"
              aria-label="Search alphabet or Morse sequence"
              className="w-60 rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(['all', 'letter', 'number', 'punctuation'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap shrink-0 transition-colors ${
                  filter === cat
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {cat === 'all' ? 'All' : `${cat}s`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Word-to-Blink Encoder */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-64 flex-1">
            <label
              htmlFor="morse-practice-input"
              className="block text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
            >
              Word-to-Blink Preview
            </label>
            <input
              id="morse-practice-input"
              type="text"
              maxLength={24}
              value={practiceText}
              onChange={(e) => setPracticeText(e.target.value)}
              placeholder="Type a word to preview its Morse pattern..."
              className="mt-2 w-full rounded-xl border border-slate-200 bg-[#F8FBFF] px-3.5 py-2 font-mono text-sm font-medium text-slate-900 uppercase focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {practiceTokens.map((token, idx) => (
              <div
                key={`${token.char}-${idx}`}
                className="flex flex-col items-center rounded-xl border border-slate-200 bg-[#F8FBFF] px-3 py-2 dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {token.char === ' ' ? 'SPACE' : token.char}
                </span>
                <span className="mt-0.5 font-mono text-sm font-semibold tracking-widest text-teal-700 dark:text-teal-400">
                  {token.code === '/' ? '/' : formatMorseSymbols(token.code)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dictionary Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No Morse symbols match "{searchQuery}". Try searching A–Z, 0–9, or patterns like ".-".
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {filtered.map((entry) => {
            const isPlaying = playingChar === entry.char;
            return (
              <button
                key={entry.char}
                type="button"
                onClick={() => handlePlayEntry(entry)}
                className={`group flex flex-col items-start justify-between rounded-2xl border p-4 text-left shadow-xs transition-colors ${
                  isPlaying
                    ? 'border-blue-600 bg-blue-50/70 dark:border-teal-400 dark:bg-teal-950/30'
                    : 'border-slate-200 bg-white hover:border-teal-400 hover:bg-[#F8FBFF] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-600 dark:hover:bg-slate-800/70'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {entry.char}
                  </span>
                  <Volume2
                    className={`h-4 w-4 transition-opacity ${
                      isPlaying
                        ? 'text-blue-600 opacity-100 dark:text-teal-400'
                        : 'text-slate-400 opacity-40 group-hover:opacity-100'
                    }`}
                  />
                </div>

                <div className="mt-3 flex items-center gap-1 font-mono text-base font-bold">
                  {Array.from(entry.code).map((sym, i) => {
                    const highlighted = isPlaying && activeSymbolIdx === i;
                    return (
                      <span
                        key={i}
                        className={`inline-block rounded px-1 ${
                          highlighted
                            ? 'bg-blue-600 text-white dark:bg-teal-400 dark:text-slate-950'
                            : sym === '.'
                              ? 'text-blue-600 dark:text-teal-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {sym === '.' ? '·' : '—'}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-2 flex w-full items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono">{entry.code}</span>
                  <span>{entry.example}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
