import React from 'react';
import { Copy, Download, Trash2, Volume2 } from 'lucide-react';
import { speakAloud } from '../utils/audio';

export interface ConversationEntry {
  id: string;
  text: string;
  morseTrace: string;
  source: 'blink' | 'phrase';
  createdAt: string;
}

interface HistoryViewProps {
  entries: ConversationEntry[];
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  onDeleteEntry,
  onClearAll,
}) => {
  const handleExportTxt = () => {
    const content = entries
      .map(
        (e) =>
          `[${new Date(e.createdAt).toLocaleString()}] (${e.source === 'blink' ? 'Eye Blink' : 'Quick Phrase'}) ${e.text}${
            e.morseTrace ? `  |  Morse: ${e.morseTrace}` : ''
          }`
      )
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blinkmorse-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
  };

  return (
    <section className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Conversation Transcript
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Saved messages generated from eye blinks and quick assistive phrases on this device.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={handleExportTxt}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Transcript</span>
          </button>
          <button
            type="button"
            disabled={entries.length === 0}
            onClick={onClearAll}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-600 whitespace-nowrap shrink-0 transition-colors hover:bg-rose-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/30"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No saved messages yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Decode text using blinks or tap a quick phrase in the Communicator to record entries here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {new Date(entry.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.source === 'blink' ? 'Blink Morse' : 'Quick Phrase'}</span>
                  {entry.morseTrace && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-mono text-slate-600 dark:text-slate-300">
                        {entry.morseTrace}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                  {entry.text}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => speakAloud(entry.text)}
                  aria-label={`Speak ${entry.text}`}
                  className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Speak</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(entry.text)}
                  aria-label={`Copy ${entry.text}`}
                  className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteEntry(entry.id)}
                  aria-label={`Delete ${entry.text}`}
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
