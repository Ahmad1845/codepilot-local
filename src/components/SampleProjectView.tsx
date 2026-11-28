import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  Info,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { createSampleCanvasImage, TASK_PRESETS } from '../data/presets';
import type { ExecutionTarget, HfModelMetadata, HfTask, InferenceResponse } from '../types/hf';

interface SampleProjectViewProps {
  modelId: string;
  task: HfTask;
  metadata: HfModelMetadata | null;
  tokenConfigured: boolean;
  onRecordRun: (entry: {
    modelId: string;
    task: HfTask;
    inputPreview: string;
    outputPreview: string;
    latencyMs: number;
    ok: boolean;
  }) => void;
}

interface ClassificationScore {
  label: string;
  score: number;
}

interface NerEntity {
  entity_group?: string;
  entity?: string;
  word: string;
  score: number;
  start?: number;
  end?: number;
}

function validateLocalhostUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const SampleProjectView: React.FC<SampleProjectViewProps> = ({
  modelId,
  task,
  metadata,
  tokenConfigured,
  onRecordRun,
}) => {
  const preset = TASK_PRESETS[task];

  const [executionTarget, setExecutionTarget] = useState<ExecutionTarget>('hf-router');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [localUrl, setLocalUrl] = useState('http://localhost:11434/v1/chat/completions');
  const [localModelName, setLocalModelName] = useState(`hf.co/${modelId}`);

  const [input, setInput] = useState(preset.sampleInputs[0]?.input ?? '');
  const [secondInput, setSecondInput] = useState(preset.sampleInputs[0]?.secondInput ?? '');
  const [candidateLabelsText, setCandidateLabelsText] = useState(
    (preset.candidateLabels ?? ['Billing & Refunds', 'Technical Bug', 'Account Access', 'Feature Request']).join(', '),
  );
  const [systemPrompt, setSystemPrompt] = useState(
    'You are CodePilot, a concise, accurate software engineering assistant. Provide clean, working code and brief explanations.',
  );
  const [temperature, setTemperature] = useState(0.4);
  const [maxNewTokens, setMaxNewTokens] = useState(320);
  const [minLength, setMinLength] = useState(20);
  const [maxLength, setMaxLength] = useState(120);
  const [imageDataUrl, setImageDataUrl] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<InferenceResponse | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const isVisionInput = task === 'image-classification' || task === 'image-to-text';
  const isCustomGgufOrAdapter = Boolean(
    metadata && (metadata.gguf || metadata.adapterConfig) && metadata.inferenceProviders.length === 0,
  );

  useEffect(() => {
    setLocalModelName(`hf.co/${modelId}`);
  }, [modelId]);

  useEffect(() => {
    if (isCustomGgufOrAdapter) {
      setExecutionTarget('local-runner');
    } else if (metadata && metadata.inferenceProviders.length > 0) {
      setExecutionTarget('hf-router');
    }
  }, [isCustomGgufOrAdapter, metadata]);

  useEffect(() => {
    const nextPreset = TASK_PRESETS[task];
    setInput(nextPreset.sampleInputs[0]?.input ?? '');
    setSecondInput(nextPreset.sampleInputs[0]?.secondInput ?? '');
    if (nextPreset.candidateLabels) {
      setCandidateLabelsText(nextPreset.candidateLabels.join(', '));
    }
    if (task === 'image-classification' || task === 'image-to-text') {
      setImageDataUrl(createSampleCanvasImage('watch'));
    } else {
      setImageDataUrl('');
    }
    setResponse(null);
  }, [task]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setResponse({
        ok: false,
        status: 400,
        latencyMs: 0,
        error: 'Selected image exceeds 4.5 MB limit. Please choose a smaller PNG, JPEG, or WebP file.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRun = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!modelId.trim()) return;

    setIsLoading(true);
    setResponse(null);

    if (executionTarget === 'local-runner') {
      const safeLocalUrl = validateLocalhostUrl(localUrl);
      if (!safeLocalUrl) {
        setIsLoading(false);
        setResponse({
          ok: false,
          status: 400,
          latencyMs: 0,
          error: 'Local Runner URL must point to http://localhost:... or http://127.0.0.1:...',
        });
        return;
      }

      const startedAt = Date.now();
      try {
        const res = await fetch(safeLocalUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: localModelName.trim() || `hf.co/${modelId}`,
            messages: [
              ...(systemPrompt.trim() ? [{ role: 'system', content: systemPrompt.trim() }] : []),
              { role: 'user', content: input },
            ],
            temperature,
            max_tokens: maxNewTokens,
          }),
        });

        const latencyMs = Date.now() - startedAt;
        const raw = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string } | string;
        };

        if (!res.ok) {
          const msg =
            typeof raw.error === 'string'
              ? raw.error
              : raw.error?.message ?? `Local runner returned HTTP ${res.status}.`;
          const outcome: InferenceResponse = { ok: false, status: res.status, latencyMs, error: msg, raw };
          setResponse(outcome);
          onRecordRun({
            modelId,
            task,
            inputPreview: input.slice(0, 90),
            outputPreview: msg,
            latencyMs,
            ok: false,
          });
          return;
        }

        const text = raw.choices?.[0]?.message?.content ?? '';
        const outcome: InferenceResponse = {
          ok: true,
          status: res.status,
          latencyMs,
          task: 'conversational',
          result: { type: 'text', generated_text: text },
          raw,
        };
        setResponse(outcome);
        onRecordRun({
          modelId,
          task,
          inputPreview: input.slice(0, 90),
          outputPreview: text.slice(0, 90) || 'Generated reply',
          latencyMs,
          ok: true,
        });
      } catch {
        const latencyMs = Date.now() - startedAt;
        const errMsg = `Could not reach ${safeLocalUrl} from your browser. Make sure Ollama ("ollama run hf.co/${modelId}") or llama-server is running locally with CORS enabled (OLLAMA_ORIGINS="*").`;
        setResponse({ ok: false, status: 0, latencyMs, error: errMsg });
        onRecordRun({
          modelId,
          task,
          inputPreview: input.slice(0, 90),
          outputPreview: 'Local runner unreachable',
          latencyMs,
          ok: false,
        });
      } finally {
        setIsLoading(false);
      }
      return;
    }

    try {
      const candidateLabels = candidateLabelsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/hf/infer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelId,
          task,
          target: executionTarget,
          endpointUrl: executionTarget === 'hf-endpoint' ? endpointUrl : undefined,
          input,
          secondInput: task === 'feature-extraction' ? secondInput : undefined,
          candidateLabels: task === 'zero-shot-classification' ? candidateLabels : undefined,
          systemPrompt: task === 'conversational' ? systemPrompt : undefined,
          imageBase64: isVisionInput ? imageDataUrl : undefined,
          parameters: {
            temperature,
            max_new_tokens: maxNewTokens,
            min_length: minLength,
            max_length: maxLength,
          },
        }),
      });

      const data = (await res.json()) as InferenceResponse;
      setResponse(data);

      onRecordRun({
        modelId,
        task,
        inputPreview: isVisionInput ? '[Image Input]' : input.slice(0, 90),
        outputPreview: data.ok ? summarizeOutputForHistory(task, data) : data.error ?? 'Error',
        latencyMs: data.latencyMs ?? 0,
        ok: Boolean(data.ok),
      });
    } catch (err) {
      setResponse({
        ok: false,
        status: 500,
        latencyMs: 0,
        error: err instanceof Error ? err.message : 'Network error calling backend proxy.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyText = async (text: string, which: 'output' | 'cmd' = 'output') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'cmd') {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1800);
      } else {
        setCopiedOutput(true);
        setTimeout(() => setCopiedOutput(false), 1800);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  const renderClassificationBars = (scores: ClassificationScore[]) => {
    const sorted = [...scores].sort((a, b) => b.score - a.score);
    const top = sorted[0];

    return (
      <div className="space-y-4">
        {top && (
          <div className="flex items-baseline justify-between pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500">Top Prediction</p>
              <p className="text-lg font-semibold text-slate-900 mt-0.5">{top.label}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500">Confidence</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-blue-600 mt-0.5">
                {(top.score * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        )}
        <div className="space-y-3">
          {sorted.slice(0, 8).map((item, idx) => {
            const pct = Math.max(0, Math.min(100, item.score * 100));
            return (
              <div key={`${item.label}-${idx}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 truncate pr-4">{item.label}</span>
                  <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
                    {pct.toFixed(2)}%
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${idx === 0 ? 'bg-blue-600' : 'bg-slate-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderStructuredResult = () => {
    if (!response) {
      return (
        <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
          <p className="text-sm font-semibold text-slate-800">Ready to run live inference</p>
          <p className="text-xs text-slate-500 mt-1.5 max-w-sm leading-relaxed">
            Pick a sample scenario or enter your own prompt on the left, then click Run Model to inspect predictions
            from <span className="font-mono text-slate-700">{modelId}</span>.
          </p>
        </div>
      );
    }

    if (!response.ok) {
      return (
        <div className="p-5 rounded-lg border border-red-200 bg-red-50/70 text-red-900 space-y-2">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Inference Request Could Not Complete</p>
              <p className="text-xs leading-relaxed text-red-800">{response.error}</p>
            </div>
          </div>
          {!tokenConfigured && executionTarget !== 'local-runner' && (
            <p className="text-xs text-red-700 pl-6.5 pt-1">
              Tip: Add your Hugging Face token as <span className="font-mono font-medium">HF_TOKEN</span> in Settings
              &rarr; Secrets to enable live Serverless Inference calls.
            </p>
          )}
        </div>
      );
    }

    const res = response.result;
    if (!res) return null;

    if (task === 'text-classification' || task === 'image-classification') {
      const raw = res.data;
      const list = Array.isArray(raw) ? (Array.isArray(raw[0]) ? raw[0] : raw) : [];
      return renderClassificationBars(list as ClassificationScore[]);
    }

    if (task === 'zero-shot-classification') {
      const obj = res.data as { labels?: string[]; scores?: number[] } | undefined;
      const pairs: ClassificationScore[] = (obj?.labels ?? []).map((label, i) => ({
        label,
        score: obj?.scores?.[i] ?? 0,
      }));
      return renderClassificationBars(pairs);
    }

    if (task === 'conversational' || res.type === 'text') {
      const text = res.generated_text ?? '';
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Generated Response</span>
            <button
              type="button"
              onClick={() => handleCopyText(text)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              {copiedOutput ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedOutput ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
            {text || 'Model returned an empty completion.'}
          </div>
        </div>
      );
    }

    if (task === 'text-generation' || task === 'summarization' || task === 'image-to-text') {
      const rawArr = Array.isArray(res.data) ? res.data : [res.data];
      const first = (rawArr[0] ?? {}) as {
        generated_text?: string;
        summary_text?: string;
      };
      const text = first.summary_text ?? first.generated_text ?? JSON.stringify(res.data, null, 2);

      const inputWords = input.trim() ? input.trim().split(/\s+/).length : 0;
      const outputWords = text.trim() ? text.trim().split(/\s+/).length : 0;

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {task === 'summarization'
                ? 'Condensed Brief'
                : task === 'image-to-text'
                  ? 'Generated Caption'
                  : 'Continuation'}
            </span>
            <button
              type="button"
              onClick={() => handleCopyText(text)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              {copiedOutput ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedOutput ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
            {text}
          </div>
          {task === 'summarization' && inputWords > 0 && (
            <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums pt-1">
              <span>Input: {inputWords} words</span>
              <span aria-hidden="true">&middot;</span>
              <span>Summary: {outputWords} words</span>
              <span aria-hidden="true">&middot;</span>
              <span>Reduction: {Math.max(0, Math.round((1 - outputWords / inputWords) * 100))}%</span>
            </div>
          )}
        </div>
      );
    }

    if (task === 'token-classification') {
      const entities = (Array.isArray(res.data) ? res.data : []) as NerEntity[];
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <span className="text-xs font-medium text-slate-500">Detected Entities</span>
            <span className="text-xs font-mono tabular-nums text-slate-600">{entities.length} matches</span>
          </div>
          {entities.length === 0 ? (
            <p className="text-sm text-slate-500">No named entities were detected in this input.</p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-3">Entity Span</th>
                    <th className="py-2.5 px-3">Label</th>
                    <th className="py-2.5 px-3 text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entities.map((ent, idx) => (
                    <tr key={`${ent.word}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-medium text-slate-900">{ent.word}</td>
                      <td className="py-2 px-3 font-mono text-xs text-blue-700">
                        {ent.entity_group ?? ent.entity ?? 'ENTITY'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-600">
                        {(ent.score * 100).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (task === 'feature-extraction') {
      const dims = res.dimensions ?? 0;
      const cosine = res.cosineSimilarity;
      const preview = res.previewA ?? [];
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Vector Dimensions</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">{dims}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Cosine Similarity</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-blue-600 mt-0.5">
                {typeof cosine === 'number' ? `${(cosine * 100).toFixed(1)}% (${cosine.toFixed(4)})` : 'Single vector'}
              </p>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">First 12 Vector Coordinates (Primary Input)</p>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs tabular-nums text-slate-700 leading-relaxed break-all">
              [{preview.map((v) => v.toFixed(5)).join(', ')}]
            </div>
          </div>
        </div>
      );
    }

    if (task === 'text-to-image' && res.dataUrl) {
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Rendered Output Image</span>
            <a
              href={res.dataUrl}
              download={`hf-output-${Date.now()}.png`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Image</span>
            </a>
          </div>
          <div className="rounded-lg border border-slate-200 overflow-hidden bg-slate-100">
            <img src={res.dataUrl} alt="Generated Hugging Face model output" className="w-full h-auto block" />
          </div>
        </div>
      );
    }

    return (
      <pre className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 overflow-x-auto">
        {JSON.stringify(response.raw, null, 2)}
      </pre>
    );
  };

  const ollamaCmd = `OLLAMA_ORIGINS="*" ollama serve & ollama run hf.co/${modelId}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Sample Real Project &middot; {preset.label}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">{preset.projectTitle}</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">{preset.projectDescription}</p>
        </div>

        {/* Execution Target Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start lg:self-auto">
          {(
            [
              { id: 'local-runner', label: 'Local GGUF (Ollama)' },
              { id: 'hf-endpoint', label: 'Dedicated HF Endpoint' },
              { id: 'hf-router', label: 'HF Router' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setExecutionTarget(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                executionTarget === opt.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Contextual Hosting / GGUF Info Banner */}
      {isCustomGgufOrAdapter && (
        <div className="p-4 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900">{modelId}</span> is published as a{' '}
              {metadata?.gguf ? `GGUF (${metadata.gguf.architecture ?? 'qwen2'})` : 'custom'}{' '}
              {metadata?.adapterConfig ? '+ PEFT LoRA adapter' : ''} repository rather than a shared HF Serverless
              Router model. Run it locally for free with Ollama or connect a Dedicated HF Endpoint URL.
            </div>
          </div>
          {executionTarget === 'local-runner' && (
            <button
              type="button"
              onClick={() => handleCopyText(ollamaCmd, 'cmd')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-mono text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCmd ? 'Copied Command' : 'Copy Ollama Command'}</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input & Controls */}
        <form
          onSubmit={handleRun}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5"
        >
          {executionTarget === 'local-runner' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Local Runner Connection (Browser Direct)</span>
                <span className="text-[11px] font-mono text-slate-500">Ollama / llama.cpp</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="local-runner-url" className="block text-[11px] font-medium text-slate-600 mb-1">
                    OpenAI-Compatible URL
                  </label>
                  <input
                    id="local-runner-url"
                    type="text"
                    value={localUrl}
                    onChange={(e) => setLocalUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label htmlFor="local-runner-model" className="block text-[11px] font-medium text-slate-600 mb-1">
                    Local Model Tag
                  </label>
                  <input
                    id="local-runner-model"
                    type="text"
                    value={localModelName}
                    onChange={(e) => setLocalModelName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                Start locally: {ollamaCmd}
              </p>
            </div>
          )}

          {executionTarget === 'hf-endpoint' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <label htmlFor="dedicated-endpoint-url" className="block text-xs font-semibold text-slate-800">
                Dedicated Hugging Face Endpoint / Space URL
              </label>
              <input
                id="dedicated-endpoint-url"
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                placeholder="https://your-id.us-east-1.aws.endpoints.huggingface.cloud"
                className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              />
              <p className="text-[11px] text-slate-500">
                Proxied securely via server with your <span className="font-mono">HF_TOKEN</span>. Accepts{' '}
                <span className="font-mono">*.endpoints.huggingface.cloud</span> or{' '}
                <span className="font-mono">*.hf.space</span>.
              </p>
            </div>
          )}

          {preset.sampleInputs.length > 0 && !isVisionInput && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">Load Sample Prompt</span>
                <button
                  type="button"
                  onClick={() => {
                    setInput(preset.sampleInputs[0]?.input ?? '');
                    setSecondInput(preset.sampleInputs[0]?.secondInput ?? '');
                    setResponse(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {preset.sampleInputs.map((sample) => (
                  <button
                    key={sample.title}
                    type="button"
                    onClick={() => {
                      setInput(sample.input);
                      if (sample.secondInput !== undefined) {
                        setSecondInput(sample.secondInput);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sample.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isVisionInput && executionTarget === 'hf-router' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">Input Image</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImageDataUrl(createSampleCanvasImage('watch'))}
                    className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Sample Watch
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageDataUrl(createSampleCanvasImage('geometry'))}
                    className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Sample Mug
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg bg-slate-50 p-4 flex flex-col items-center justify-center gap-3">
                {imageDataUrl ? (
                  <img
                    src={imageDataUrl}
                    alt="Selected model input preview"
                    className="max-h-56 w-auto rounded border border-slate-200 object-contain bg-white"
                  />
                ) : (
                  <div className="py-10 text-center text-slate-400">
                    <ImageIcon className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-xs">No image selected</p>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Local Image (PNG / JPG)</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileChange} />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {(task === 'conversational' || executionTarget !== 'hf-router') && (
                <div>
                  <label htmlFor="hf-system-prompt" className="block text-xs font-medium text-slate-700 mb-1.5">
                    System Instruction
                  </label>
                  <input
                    id="hf-system-prompt"
                    type="text"
                    value={systemPrompt}
                    onChange={(e) => setSystemPrompt(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              )}

              <div>
                <label htmlFor="hf-primary-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                  {task === 'feature-extraction'
                    ? 'Primary Text (Document A)'
                    : task === 'text-to-image'
                      ? 'Image Prompt'
                      : 'Prompt / Model Input'}
                </label>
                <textarea
                  id="hf-primary-input"
                  rows={5}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter coding prompt or text for your Hugging Face model..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 leading-relaxed"
                />
              </div>

              {task === 'feature-extraction' && executionTarget === 'hf-router' && (
                <div>
                  <label htmlFor="hf-second-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Comparison Text (Document B — optional for cosine similarity)
                  </label>
                  <textarea
                    id="hf-second-input"
                    rows={3}
                    value={secondInput}
                    onChange={(e) => setSecondInput(e.target.value)}
                    placeholder="Enter a second text to measure semantic similarity..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 leading-relaxed"
                  />
                </div>
              )}

              {task === 'zero-shot-classification' && executionTarget === 'hf-router' && (
                <div>
                  <label htmlFor="hf-candidate-labels" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Candidate Queue Labels (comma-separated)
                  </label>
                  <input
                    id="hf-candidate-labels"
                    type="text"
                    value={candidateLabelsText}
                    onChange={(e) => setCandidateLabelsText(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              )}
            </div>
          )}

          {(task === 'conversational' || task === 'text-generation' || executionTarget !== 'hf-router') && (
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-600">Temperature</span>
                  <span className="font-mono tabular-nums text-slate-900">{temperature.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.5}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-600">Max Tokens</span>
                  <span className="font-mono tabular-nums text-slate-900">{maxNewTokens}</span>
                </div>
                <input
                  type="range"
                  min={32}
                  max={1024}
                  step={32}
                  value={maxNewTokens}
                  onChange={(e) => setMaxNewTokens(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>
            </div>
          )}

          {task === 'summarization' && executionTarget === 'hf-router' && (
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-600">Min Length</span>
                  <span className="font-mono tabular-nums text-slate-900">{minLength}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={80}
                  step={5}
                  value={minLength}
                  onChange={(e) => setMinLength(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-600">Max Length</span>
                  <span className="font-mono tabular-nums text-slate-900">{maxLength}</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={300}
                  step={10}
                  value={maxLength}
                  onChange={(e) => setMaxLength(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500 font-mono truncate max-w-[230px]" title={modelId}>
              {modelId}
            </span>
            <button
              type="submit"
              disabled={isLoading || (!isVisionInput && !input.trim())}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isLoading ? 'Running Model...' : 'Run Model'}</span>
            </button>
          </div>
        </form>

        {/* Right: Output Panel */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-900 text-sm">Model Output</span>
              {response && (
                <>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono tabular-nums">HTTP {response.status}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="font-mono tabular-nums">{response.latencyMs} ms</span>
                </>
              )}
            </div>
            {response?.raw !== undefined && (
              <button
                type="button"
                onClick={() => setShowRawJson((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showRawJson ? 'Formatted View' : 'Raw JSON'}</span>
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="space-y-3 py-6">
              <div className="h-4 bg-slate-100 rounded w-1/3 animate-pulse" />
              <div className="h-8 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-8 bg-slate-100 rounded w-5/6 animate-pulse" />
              <div className="h-8 bg-slate-100 rounded w-2/3 animate-pulse" />
            </div>
          ) : showRawJson && response?.raw !== undefined ? (
            <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-[420px]">
              {JSON.stringify(response.raw, null, 2)}
            </pre>
          ) : (
            renderStructuredResult()
          )}
        </div>
      </div>
    </div>
  );
};

function summarizeOutputForHistory(task: HfTask, res: InferenceResponse): string {
  if (!res.result) return 'Completed';
  if (res.result.type === 'text') {
    return (res.result.generated_text ?? '').slice(0, 90) || 'Generated reply';
  }
  if (res.result.type === 'image') {
    return `Generated image (${res.result.mimeType ?? 'image/png'})`;
  }
  if (res.result.type === 'embeddings') {
    return typeof res.result.cosineSimilarity === 'number'
      ? `Similarity ${(res.result.cosineSimilarity * 100).toFixed(1)}% (${res.result.dimensions} dims)`
      : `${res.result.dimensions ?? 0} dimensions`;
  }
  const data = res.result.data;
  if (task === 'zero-shot-classification' && typeof data === 'object' && data !== null) {
    const obj = data as { labels?: string[]; scores?: number[] };
    if (obj.labels?.[0]) {
      const pct = typeof obj.scores?.[0] === 'number' ? ` (${(obj.scores[0] * 100).toFixed(1)}%)` : '';
      return `${obj.labels[0]}${pct}`;
    }
  }
  if (Array.isArray(data)) {
    const first = Array.isArray(data[0]) ? data[0][0] : data[0];
    if (first && typeof first === 'object') {
      const f = first as {
        label?: string;
        score?: number;
        summary_text?: string;
        generated_text?: string;
        word?: string;
      };
      if (f.label) {
        return `${f.label}${typeof f.score === 'number' ? ` (${(f.score * 100).toFixed(1)}%)` : ''}`;
      }
      if (f.summary_text) return f.summary_text.slice(0, 90);
      if (f.generated_text) return f.generated_text.slice(0, 90);
      if (f.word) return `${data.length} entities detected`;
    }
  }
  return 'Completed';
}
