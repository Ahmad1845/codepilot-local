import React, { useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { RunHistoryEntry } from '../types/hf';

interface RunHistoryViewProps {
  entries: RunHistoryEntry[];
  onClear: () => void;
}

export const RunHistoryView: React.FC<RunHistoryViewProps> = ({ entries, onClear }) => {
  const [query, setQuery] = useState('');

  const filtered = entries.filter((entry) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      entry.modelId.toLowerCase().includes(q) ||
      entry.task.toLowerCase().includes(q) ||
      entry.inputPreview.toLowerCase().includes(q) ||
      entry.outputPreview.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Execution Log</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">Inference Run History</h1>
          <p className="text-sm text-slate-600 mt-1">
            Recent model calls executed in this workspace, stored locally in your browser session.
          </p>
        </div>

        <button
          type="button"
          onClick={onClear}
          disabled={entries.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear History</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search runs by model or text..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
            {filtered.length} {filtered.length === 1 ? 'run' : 'runs'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-medium w-32">Time</th>
                <th className="py-2.5 px-4 font-medium w-52">Model &amp; Task</th>
                <th className="py-2.5 px-4 font-medium">Input Preview</th>
                <th className="py-2.5 px-4 font-medium">Output Summary</th>
                <th className="py-2.5 px-4 font-medium text-right w-24">Status</th>
                <th className="py-2.5 px-4 font-medium text-right w-24">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    {entries.length === 0
                      ? 'No inference runs recorded yet. Run your model in the Sample Project tab to log calls here.'
                      : 'No runs match your search filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-mono text-slate-900 truncate max-w-[200px]" title={entry.modelId}>
                        {entry.modelId}
                      </p>
                      <p className="text-slate-500 mt-0.5">{entry.task}</p>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 max-w-xs truncate" title={entry.inputPreview}>
                      {entry.inputPreview}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800 max-w-xs truncate" title={entry.outputPreview}>
                      {entry.outputPreview}
                    </td>
                    <td className="py-2.5 px-4 text-right font-medium">
                      <span className={entry.ok ? 'text-emerald-700' : 'text-red-700'}>
                        {entry.ok ? 'Success' : 'Failed'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {entry.latencyMs} ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
