import React, { useEffect, useState } from 'react';
import { Download, Play, Plus, Search, Trash2 } from 'lucide-react';
import { extractTopPrediction, TASK_PRESETS } from '../data/presets';
import type { BatchItem, BatchResultRow, HfTask } from '../types/hf';

interface BatchTriageViewProps {
  modelId: string;
  task: HfTask;
}

export const BatchTriageView: React.FC<BatchTriageViewProps> = ({ modelId, task }) => {
  const preset = TASK_PRESETS[task];
  const isBatchCompatible =
    task !== 'image-classification' && task !== 'image-to-text' && task !== 'text-to-image';

  const [items, setItems] = useState<BatchItem[]>(preset.batchSeed);
  const [results, setResults] = useState<Record<string, BatchResultRow>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setItems(TASK_PRESETS[task].batchSeed);
    setResults({});
    setErrorMsg(null);
  }, [task]);

  const handleAddRow = () => {
    if (items.length >= 10) return;
    const nextIndex = items.length + 1;
    setItems((prev) => [
      ...prev,
      {
        id: `ROW-${100 + nextIndex}`,
        label: `Sample ${nextIndex}`,
        text: '',
      },
    ]);
  };

  const handleUpdateRow = (id: string, field: 'label' | 'text', value: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const handleRemoveRow = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setResults((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleRunBatch = async () => {
    const validItems = items.filter((item) => item.text.trim().length > 0);
    if (validItems.length === 0) return;

    setIsRunning(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/hf/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          task,
          items: validItems.map((i) => ({ id: i.id, text: i.text })),
          candidateLabels: preset.candidateLabels,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        results?: Array<{
          id: string;
          text: string;
          ok: boolean;
          status: number;
          latencyMs: number;
          error?: string;
          result?: { type: string; data?: unknown; generated_text?: string; dimensions?: number };
        }>;
      };

      if (!res.ok) {
        setErrorMsg(payload.error ?? `Batch evaluation returned HTTP ${res.status}`);
        return;
      }

      const nextMap: Record<string, BatchResultRow> = {};
      for (const r of payload.results ?? []) {
        const matched = items.find((i) => i.id === r.id);
        let topPrediction = '—';
        let confidence: number | null = null;

        if (r.ok && r.result) {
          if (r.result.type === 'text') {
            topPrediction = (r.result.generated_text ?? '').slice(0, 140) || 'Generated text';
          } else if (r.result.type === 'embeddings') {
            topPrediction = `${r.result.dimensions ?? 0}d vector`;
          } else {
            const parsed = extractTopPrediction(task, r.result.data);
            topPrediction = parsed.label;
            confidence = parsed.score;
          }
        } else if (!r.ok) {
          topPrediction = r.error ?? 'Failed';
        }

        nextMap[r.id] = {
          id: r.id,
          label: matched?.label ?? r.id,
          text: r.text,
          ok: r.ok,
          status: r.status,
          latencyMs: r.latencyMs,
          topPrediction,
          confidence,
          error: r.error,
        };
      }
      setResults(nextMap);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch request failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Title', 'Input Text', 'Status', 'Prediction', 'Confidence', 'Latency (ms)'];
    const lines = [headers.join(',')];
    for (const item of items) {
      const r = results[item.id];
      const row = [
        csvCell(item.id),
        csvCell(item.label),
        csvCell(item.text),
        csvCell(r ? (r.ok ? 'OK' : `HTTP ${r.status}`) : 'Pending'),
        csvCell(r?.topPrediction ?? ''),
        csvCell(r?.confidence !== null && r?.confidence !== undefined ? `${(r.confidence * 100).toFixed(1)}%` : ''),
        csvCell(r ? String(r.latencyMs) : ''),
      ];
      lines.push(row.join(','));
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hf-batch-${task}-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredItems = items.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const res = results[item.id];
    return (
      item.id.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.text.toLowerCase().includes(q) ||
      (res?.topPrediction.toLowerCase().includes(q) ?? false)
    );
  });

  if (!isBatchCompatible) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h2 className="text-lg font-semibold text-slate-900">Batch Text Grid Unavailable for Vision Tasks</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Use the Sample Project tab to test <span className="font-mono text-slate-700">{task}</span> inputs
          interactively, or switch to a text classification, summarization, NER, or LLM task for CSV batch triage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Batch Evaluation &middot; {preset.label}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">Batch Triage &amp; CSV Export</h1>
          <p className="text-sm text-slate-600 mt-1">
            Evaluate up to 10 real records against <span className="font-mono text-slate-800">{modelId}</span> in one
            pass and export the predictions.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={Object.keys(results).length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleRunBatch}
            disabled={isRunning || items.every((i) => !i.text.trim())}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isRunning ? 'Running Batch...' : 'Run Batch Evaluation'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">{errorMsg}</div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/60">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter rows or predictions..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={handleAddRow}
            disabled={items.length >= 10}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row ({items.length}/10)</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4 w-28">Record ID</th>
                <th className="py-2.5 px-4 w-44">Context</th>
                <th className="py-2.5 px-4">Input Payload</th>
                <th className="py-2.5 px-4 w-56">Model Output</th>
                <th className="py-2.5 px-4 w-24 text-right">Score</th>
                <th className="py-2.5 px-4 w-24 text-right">Latency</th>
                <th className="py-2.5 px-3 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    No matching records. Clear the filter or add a new row.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const rowRes = results[item.id];
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{item.id}</td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => handleUpdateRow(item.id, 'label', e.target.value)}
                          className="w-full px-2 py-1 text-xs rounded border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white bg-transparent text-slate-800 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <textarea
                          rows={2}
                          value={item.text}
                          onChange={(e) => handleUpdateRow(item.id, 'text', e.target.value)}
                          placeholder="Enter sample text..."
                          className="w-full px-2 py-1 text-xs rounded border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white bg-transparent text-slate-800 focus:outline-none resize-y leading-relaxed"
                        />
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        {isRunning && !rowRes ? (
                          <div className="h-4 bg-slate-100 rounded w-32 animate-pulse" />
                        ) : rowRes ? (
                          <span className={rowRes.ok ? 'font-medium text-slate-900' : 'text-red-700'}>
                            {rowRes.topPrediction}
                          </span>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {rowRes?.confidence !== null && rowRes?.confidence !== undefined
                          ? `${(rowRes.confidence * 100).toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                        {rowRes ? `${rowRes.latencyMs} ms` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(item.id)}
                          aria-label={`Remove ${item.id}`}
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}
