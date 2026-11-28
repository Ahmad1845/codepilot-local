import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCheck2,
  HardDriveUpload,
  Send,
  Settings2,
} from 'lucide-react';
import type { ExecutionTarget } from '../types/hf';

export interface PilotMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  filesReadCount?: number;
  latencyMs?: number;
}

export interface CodePilotFinding {
  line?: number | string;
  category?: string;
  severity?: string;
  issue?: string;
  issue_description?: string;
  fix?: string;
}

interface CodePilotPanelProps {
  modelId: string;
  ggufFilename: string | null;
  fileCount: number;
  activePath: string | null;
  includeFullCodebase: boolean;
  onToggleFullCodebase: (val: boolean) => void;
  executionTarget: ExecutionTarget;
  onExecutionTargetChange: (val: ExecutionTarget) => void;
  localUrl: string;
  onLocalUrlChange: (val: string) => void;
  endpointUrl: string;
  onEndpointUrlChange: (val: string) => void;
  browserModelLoaded: boolean;
  browserModelLoading: boolean;
  browserDownloadPct: number;
  browserDownloadText: string;
  onLoadBrowserModel: () => void;
  onLoadLocalGgufFile: (file: File) => void;
  messages: PilotMessage[];
  isRunning: boolean;
  onSendPrompt: (prompt: string) => void;
  onQuickAction: (action: 'audit' | 'explain' | 'guess' | 'bugs' | 'tests') => void;
  onInsertCode: (code: string) => void;
  onReplaceActiveFile: (code: string) => void;
  onJumpToLine?: (line: number) => void;
}

interface MessageSegment {
  type: 'text' | 'code';
  lang?: string;
  content: string;
}

function tryParseCodePilotFindings(raw: string): { findings: CodePilotFinding[]; rawJson: string } | null {
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    const lines = cleaned.split('\n');
    if (lines[0].startsWith('```')) lines.shift();
    if (lines.length > 0 && lines[lines.length - 1].startsWith('```')) lines.pop();
    cleaned = lines.join('\n').trim();
  }
  if (!cleaned.startsWith('{') || !cleaned.includes('"findings"')) return null;
  try {
    const parsed = JSON.parse(cleaned) as { findings?: unknown };
    if (Array.isArray(parsed.findings)) {
      return {
        findings: parsed.findings as CodePilotFinding[],
        rawJson: JSON.stringify(parsed, null, 2),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function parseMessageSegments(content: string): MessageSegment[] {
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const segments: MessageSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: content.slice(lastIndex, match.index) });
    }
    segments.push({ type: 'code', lang: match[1] || 'code', content: match[2].trimEnd() });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', content: content.slice(lastIndex) });
  }
  return segments;
}

export const CodePilotPanel: React.FC<CodePilotPanelProps> = ({
  modelId,
  ggufFilename,
  fileCount,
  activePath,
  includeFullCodebase,
  onToggleFullCodebase,
  executionTarget,
  onExecutionTargetChange,
  localUrl,
  onLocalUrlChange,
  endpointUrl,
  onEndpointUrlChange,
  browserModelLoaded,
  browserModelLoading,
  browserDownloadPct,
  browserDownloadText,
  onLoadBrowserModel,
  onLoadLocalGgufFile,
  messages,
  isRunning,
  onSendPrompt,
  onQuickAction,
  onInsertCode,
  onReplaceActiveFile,
  onJumpToLine,
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [showRunnerSettings, setShowRunnerSettings] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const ggufInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isRunning]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promptInput.trim();
    if (!cleaned || isRunning || browserModelLoading) return;
    setPromptInput('');
    onSendPrompt(cleaned);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const ollamaCmd = `OLLAMA_ORIGINS="*" ollama serve & ollama run hf.co/${modelId}`;

  return (
    <aside className="w-full lg:w-[400px] xl:w-[430px] shrink-0 h-full bg-[#111622] border-l border-slate-800 flex flex-col text-slate-200 overflow-hidden">
      {/* Panel Header */}
      <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate">CodePilot Assistant</p>
          <p className="text-[11px] font-mono text-slate-400 truncate">{modelId}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowRunnerSettings((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-700 bg-[#0B0F17] text-[11px] font-medium text-slate-300 hover:text-white shrink-0"
        >
          <Settings2 className="w-3 h-3" />
          <span>Runner</span>
          {showRunnerSettings ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* Browser GGUF Engine Bar */}
      {executionTarget === 'browser-wasm' && (
        <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0E131D] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-slate-300 truncate">
              {browserModelLoading
                ? 'Loading GGUF into browser...'
                : browserModelLoaded
                  ? 'Browser GGUF Ready (Q4_K_M)'
                  : `In-Browser GGUF (${ggufFilename ?? 'Qwen2.5-Coder-1.5B-Instruct.Q4_K_M.gguf'})`}
            </span>
            {!browserModelLoaded && !browserModelLoading && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onLoadBrowserModel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  <span>Load Model</span>
                </button>
                <button
                  type="button"
                  onClick={() => ggufInputRef.current?.click()}
                  title="Load a .gguf file from your computer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 bg-[#0B0F17] text-slate-300 hover:text-white text-[11px] whitespace-nowrap"
                >
                  <HardDriveUpload className="w-3 h-3" />
                  <span>.gguf</span>
                </button>
              </div>
            )}
          </div>

          <input
            ref={ggufInputRef}
            type="file"
            accept=".gguf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onLoadLocalGgufFile(file);
              e.target.value = '';
            }}
          />

          {browserModelLoading && (
            <div className="space-y-1">
              <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-200"
                  style={{ width: `${Math.max(4, browserDownloadPct)}%` }}
                />
              </div>
              <p className="text-[10px] font-mono tabular-nums text-slate-400">
                {browserDownloadText || `${browserDownloadPct}%`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Runner / Endpoint Config */}
      {showRunnerSettings && (
        <div className="p-3.5 border-b border-slate-800 bg-[#0B0F17] space-y-3 text-xs shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#111622] rounded border border-slate-800">
            {(
              [
                { id: 'browser-wasm', label: 'Browser GGUF' },
                { id: 'hf-endpoint', label: 'HF Endpoint' },
                { id: 'local-runner', label: 'Local Ollama' },
                { id: 'hf-router', label: 'HF Router' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onExecutionTargetChange(item.id)}
                className={`py-1 px-2 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  executionTarget === item.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {executionTarget === 'browser-wasm' && (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Downloads and caches your <span className="font-mono text-slate-200">.gguf</span> directly in your
              browser using WebAssembly/WebGPU — works inside the preview with zero local setup.
            </p>
          )}

          {executionTarget === 'local-runner' && (
            <div className="space-y-2">
              <label htmlFor="pilot-local-url" className="block text-[11px] text-slate-400">
                Ollama / llama.cpp URL (works when running app locally)
              </label>
              <input
                id="pilot-local-url"
                type="text"
                value={localUrl}
                onChange={(e) => onLocalUrlChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#111622] border border-slate-700 font-mono text-[11px] text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <code className="text-[10px] font-mono text-slate-400 truncate">{ollamaCmd}</code>
                <button
                  type="button"
                  onClick={() => handleCopy('ollama-cmd', ollamaCmd)}
                  className="text-[11px] text-blue-400 hover:text-blue-300 shrink-0 font-medium"
                >
                  {copiedId === 'ollama-cmd' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {executionTarget === 'hf-endpoint' && (
            <div className="space-y-1.5">
              <label htmlFor="pilot-hf-endpoint" className="block text-[11px] text-slate-400">
                Dedicated HF Endpoint / Space URL (uses server HF_TOKEN)
              </label>
              <input
                id="pilot-hf-endpoint"
                type="url"
                value={endpointUrl}
                onChange={(e) => onEndpointUrlChange(e.target.value)}
                placeholder="https://your-id.endpoints.huggingface.cloud"
                className="w-full px-2.5 py-1.5 rounded bg-[#111622] border border-slate-700 font-mono text-[11px] text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {executionTarget === 'hf-router' && (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Calls Hugging Face Router with server <span className="font-mono text-slate-200">HF_TOKEN</span>. Use
              Browser GGUF or Dedicated HF Endpoint for custom GGUF/LoRA repos.
            </p>
          )}
        </div>
      )}

      {/* Codebase Context Bar */}
      <div className="px-4 py-2 border-b border-slate-800/80 bg-[#0E131D] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] text-slate-400 truncate">
          Context:{' '}
          <span className="text-slate-200 font-mono">
            {includeFullCodebase ? `All ${fileCount} codebase files` : activePath ?? 'No file'}
          </span>
        </span>
        <div className="flex items-center gap-1 p-0.5 bg-[#0B0F17] rounded border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFullCodebase(true)}
            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
              includeFullCodebase ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Full Codebase
          </button>
          <button
            type="button"
            onClick={() => onToggleFullCodebase(false)}
            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
              !includeFullCodebase ? 'bg-slate-800 text-white' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Active File
          </button>
        </div>
      </div>

      {/* Chat Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="py-5 space-y-3 text-xs text-slate-400">
            <p className="text-slate-200 font-semibold text-sm">Read &amp; Edit Full Codebase</p>
            <p className="leading-relaxed">
              Ask <span className="font-mono text-slate-200">{modelId}</span> to read all {fileCount} files in the
              workspace, trace bugs across routes and hooks, guess the next lines at your cursor, or generate tests.
            </p>
            {executionTarget === 'browser-wasm' && !browserModelLoaded && (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Click <span className="text-slate-300 font-medium">Load Model</span> above (or send any prompt) to
                download and cache your GGUF model directly in your browser.
              </p>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="bg-slate-800/70 border border-slate-700/80 rounded-lg p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-medium text-slate-200">You</span>
                    {msg.filesReadCount !== undefined && (
                      <span className="font-mono tabular-nums">Attached {msg.filesReadCount} files</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                </div>
              );
            }

            if (msg.role === 'error') {
              return (
                <div key={msg.id} className="bg-red-950/40 border border-red-800/60 rounded-lg p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Model Runner Notice</span>
                  </div>
                  <p className="text-xs text-red-200/90 leading-relaxed">{msg.content}</p>
                </div>
              );
            }

            const structuredReview = tryParseCodePilotFindings(msg.content);
            if (structuredReview) {
              const { findings, rawJson } = structuredReview;
              const jsonCodeId = `${msg.id}-raw-json`;
              return (
                <div key={msg.id} className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-blue-400">CodePilot Local Review (Valid JSON)</span>
                    {msg.latencyMs !== undefined && (
                      <span className="font-mono tabular-nums">{msg.latencyMs} ms</span>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-700 bg-[#0B0F17] p-3 space-y-2.5 text-xs">
                    {findings.length === 0 ? (
                      <div className="text-emerald-400 font-medium">
                        Clean code! No security vulnerabilities, bugs, or resource leaks detected (0 findings).
                      </div>
                    ) : (
                      <>
                        <div className="text-slate-300 font-semibold font-mono tabular-nums">
                          Found {findings.length} issue(s):
                        </div>
                        <div className="space-y-2 divide-y divide-slate-800">
                          {findings.map((f, idx) => {
                            const lineNum = Number(f.line);
                            const sev = String(f.severity ?? 'medium').toUpperCase();
                            const cat = String(f.category ?? 'general').toUpperCase();
                            const issueText = f.issue ?? f.issue_description ?? 'Issue detected';
                            const fixText = f.fix ?? 'See recommended remediation';
                            return (
                              <div key={idx} className={idx > 0 ? 'pt-2 space-y-1' : 'space-y-1'}>
                                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                                  <span className="text-amber-300 font-semibold">
                                    [{idx + 1}] Line {String(f.line ?? '?')} | [{sev}] {cat}
                                  </span>
                                  {!Number.isNaN(lineNum) && lineNum > 0 && onJumpToLine && (
                                    <button
                                      type="button"
                                      onClick={() => onJumpToLine(lineNum)}
                                      className="text-blue-400 hover:text-blue-300 underline"
                                    >
                                      Jump to line {lineNum}
                                    </button>
                                  )}
                                </div>
                                <p className="text-slate-200 leading-relaxed">
                                  <span className="text-slate-400 font-mono">Issue: </span>
                                  {issueText}
                                </p>
                                <p className="text-emerald-300/90 leading-relaxed">
                                  <span className="text-slate-400 font-mono">Fix: </span>
                                  {fixText}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0B0F17] overflow-hidden">
                    <div className="px-3 py-1 bg-[#161D2B] border-b border-slate-800 flex items-center justify-between">
                      <span className="text-[10px] font-mono text-slate-400">Strict Schema Output (json)</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(jsonCodeId, rawJson)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        {copiedId === jsonCodeId ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === jsonCodeId ? 'Copied' : 'Copy JSON'}</span>
                      </button>
                    </div>
                    <pre className="p-2.5 font-mono text-[11px] text-slate-300 overflow-x-auto">{rawJson}</pre>
                  </div>
                </div>
              );
            }

            const segments = parseMessageSegments(msg.content);
            return (
              <div key={msg.id} className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-semibold text-blue-400">CodePilot</span>
                  {msg.latencyMs !== undefined && (
                    <span className="font-mono tabular-nums">{msg.latencyMs} ms</span>
                  )}
                </div>
                <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
                  {segments.map((seg, idx) => {
                    if (seg.type === 'text') {
                      return (
                        <p key={idx} className="whitespace-pre-wrap">
                          {seg.content.trim()}
                        </p>
                      );
                    }
                    const codeId = `${msg.id}-code-${idx}`;
                    return (
                      <div key={codeId} className="rounded-lg border border-slate-700 bg-[#0B0F17] overflow-hidden">
                        <div className="px-3 py-1.5 bg-[#161D2B] border-b border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-slate-400">{seg.lang}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(codeId, seg.content)}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                            >
                              {copiedId === codeId ? (
                                <Check className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{copiedId === codeId ? 'Copied' : 'Copy'}</span>
                            </button>
                            {activePath && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onInsertCode(seg.content)}
                                  title="Insert snippet at editor cursor"
                                  className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                                >
                                  <ArrowDownToLine className="w-3 h-3" />
                                  <span>Insert</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReplaceActiveFile(seg.content)}
                                  title="Replace active file contents"
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                                >
                                  <FileCheck2 className="w-3 h-3" />
                                  <span>Apply</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <pre className="p-3 font-mono text-[11.5px] leading-relaxed text-slate-100 overflow-x-auto">
                          {seg.content}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        {isRunning && (
          <div className="space-y-2 py-2">
            <div className="h-3 bg-slate-800 rounded w-1/3 animate-pulse" />
            <div className="h-3 bg-slate-800 rounded w-5/6 animate-pulse" />
            <div className="h-3 bg-slate-800 rounded w-2/3 animate-pulse" />
          </div>
        )}
      </div>

      {/* Quick Actions + Prompt Input */}
      <div className="p-3 border-t border-slate-800 bg-[#0E131D] space-y-2.5 shrink-0">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={isRunning || browserModelLoading}
            onClick={() => onQuickAction('audit')}
            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-[11px] font-medium text-white disabled:opacity-50 whitespace-nowrap"
          >
            Audit Active File (JSON)
          </button>
          {(
            [
              { id: 'explain', label: 'Explain Codebase' },
              { id: 'guess', label: 'Guess Next' },
              { id: 'bugs', label: 'Find Bugs' },
              { id: 'tests', label: 'Write Tests' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              disabled={isRunning || browserModelLoading}
              onClick={() => onQuickAction(btn.id)}
              className="px-2.5 py-1 rounded border border-slate-700 bg-[#111622] text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-50 whitespace-nowrap"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <textarea
            rows={2}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask CodePilot about your codebase... (Enter to send)"
            className="flex-1 px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none leading-relaxed"
          />
          <button
            type="submit"
            disabled={isRunning || browserModelLoading || !promptInput.trim()}
            aria-label="Send prompt"
            className="p-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
};
