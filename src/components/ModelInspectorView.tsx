import React from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import type { HfModelMetadata } from '../types/hf';

interface ModelInspectorViewProps {
  modelId: string;
  metadata: HfModelMetadata | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export const ModelInspectorView: React.FC<ModelInspectorViewProps> = ({
  modelId,
  metadata,
  isLoading,
  error,
  onRefresh,
}) => {
  const formatBytes = (bytes: number | null) => {
    if (bytes === null) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const hubUrl = `https://huggingface.co/${modelId}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Hugging Face Hub Metadata</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1 font-mono">{modelId}</h1>
          {metadata && (
            <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {metadata.pipeline_tag ?? (metadata.gguf ? 'conversational / gguf' : 'untagged pipeline')} &middot;{' '}
              {metadata.library_name ?? (metadata.adapterConfig ? 'peft + gguf' : 'custom runtime')} &middot;{' '}
              {metadata.downloads.toLocaleString()} downloads &middot; {metadata.likes.toLocaleString()} likes
            </p>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Hub</span>
          </button>
          <a
            href={hubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <span>Open on Hugging Face</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 leading-relaxed">
          {error}
        </div>
      )}

      {isLoading && !metadata ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 bg-slate-100 rounded w-1/3 animate-pulse" />
          <div className="h-24 bg-slate-100 rounded w-full animate-pulse" />
        </div>
      ) : metadata ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Summary, GGUF/Adapter Specs & Files */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">Repository Summary</h2>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Author / Namespace</dt>
                  <dd className="font-mono text-slate-900">{metadata.author}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Visibility</dt>
                  <dd className="font-medium text-slate-900">
                    {metadata.private ? 'Private' : metadata.gated ? 'Gated Public' : 'Public'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">HF Serverless Providers</dt>
                  <dd className="font-mono text-slate-900">
                    {metadata.inferenceProviders.length > 0
                      ? metadata.inferenceProviders.join(', ')
                      : 'None (Local / Endpoint)'}
                  </dd>
                </div>
                {metadata.gguf && (
                  <>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">GGUF Architecture</dt>
                      <dd className="font-mono text-slate-900">{metadata.gguf.architecture ?? '—'}</dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Context Window</dt>
                      <dd className="font-mono tabular-nums text-slate-900">
                        {metadata.gguf.context_length ? `${metadata.gguf.context_length.toLocaleString()} tokens` : '—'}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">GGUF Model Weight</dt>
                      <dd className="font-mono tabular-nums text-slate-900">{formatBytes(metadata.gguf.total)}</dd>
                    </div>
                  </>
                )}
                {metadata.adapterConfig && (
                  <>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Base Model</dt>
                      <dd className="font-mono text-slate-900 truncate max-w-[210px]" title={metadata.adapterConfig.base_model_name_or_path ?? ''}>
                        {metadata.adapterConfig.base_model_name_or_path ?? '—'}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-500">PEFT Adapter</dt>
                      <dd className="font-mono tabular-nums text-slate-900">
                        {metadata.adapterConfig.peft_type ?? 'LORA'} &middot; r={metadata.adapterConfig.r ?? '—'} &middot;
                        alpha={metadata.adapterConfig.lora_alpha ?? '—'}
                      </dd>
                    </div>
                  </>
                )}
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="font-mono tabular-nums text-slate-700">
                    {metadata.lastModified ? new Date(metadata.lastModified).toLocaleDateString() : '—'}
                  </dd>
                </div>
              </dl>

              {metadata.tags.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1.5">Hub Tags</p>
                  <p className="text-xs text-slate-600 leading-relaxed font-mono">{metadata.tags.join(' · ')}</p>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Repository Files</h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {metadata.siblings.length} files shown
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-4 font-medium">Filename</th>
                      <th className="py-2 px-4 font-medium text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metadata.siblings.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-6 px-4 text-center text-slate-400">
                          No file listing returned by Hub API.
                        </td>
                      </tr>
                    ) : (
                      metadata.siblings.map((file) => (
                        <tr key={file.rfilename} className="hover:bg-slate-50/70">
                          <td className="py-2 px-4 font-mono text-slate-800 truncate max-w-[260px]" title={file.rfilename}>
                            {file.rfilename}
                          </td>
                          <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatBytes(file.size)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right: Model Card README Excerpt */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Model Card (README.md)</h2>
              <span className="text-xs text-slate-500">Plain-text excerpt</span>
            </div>
            <div className="p-5">
              {metadata.readmeExcerpt ? (
                <pre className="text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed max-h-[540px] overflow-y-auto">
                  {metadata.readmeExcerpt}
                </pre>
              ) : (
                <p className="text-xs text-slate-500 py-8 text-center">
                  No README.md found in this repository&apos;s main branch.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">No Hub Metadata Loaded</p>
          <p className="text-xs text-slate-500">
            Enter a Hugging Face model repository ID in the top bar and click Connect to load its model card.
          </p>
        </div>
      )}
    </div>
  );
};
