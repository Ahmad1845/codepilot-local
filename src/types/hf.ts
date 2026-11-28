export type HfTask =
  | 'text-classification'
  | 'zero-shot-classification'
  | 'text-generation'
  | 'conversational'
  | 'summarization'
  | 'token-classification'
  | 'feature-extraction'
  | 'image-classification'
  | 'image-to-text'
  | 'text-to-image';

export type ExecutionTarget = 'browser-wasm' | 'hf-router' | 'hf-endpoint' | 'local-runner';

export interface HfSiblingFile {
  rfilename: string;
  size: number | null;
}

export interface HfGgufInfo {
  total: number | null;
  architecture: string | null;
  context_length: number | null;
}

export interface HfAdapterConfig {
  subfolder: string;
  base_model_name_or_path: string | null;
  peft_type: string | null;
  r: number | null;
  lora_alpha: number | null;
  task_type: string | null;
}

export interface HfModelMetadata {
  id: string;
  author: string;
  pipeline_tag: string | null;
  library_name: string | null;
  downloads: number;
  likes: number;
  private: boolean;
  gated: boolean | string;
  inference: string | null;
  inferenceProviders: string[];
  gguf: HfGgufInfo | null;
  adapterConfig: HfAdapterConfig | null;
  lastModified: string | null;
  tags: string[];
  siblings: HfSiblingFile[];
  readmeExcerpt: string;
}

export interface InferenceResponse {
  ok: boolean;
  status: number;
  latencyMs: number;
  task?: string;
  error?: string;
  result?: {
    type: string;
    data?: unknown;
    generated_text?: string;
    usage?: unknown;
    mimeType?: string;
    dataUrl?: string;
    dimensions?: number;
    previewA?: number[];
    previewB?: number[] | null;
    cosineSimilarity?: number | null;
  };
  raw?: unknown;
}

export interface BatchItem {
  id: string;
  label: string;
  text: string;
}

export interface BatchResultRow {
  id: string;
  label: string;
  text: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  topPrediction: string;
  confidence: number | null;
  error?: string;
  raw?: unknown;
}

export interface RunHistoryEntry {
  id: string;
  timestamp: string;
  modelId: string;
  task: HfTask;
  inputPreview: string;
  outputPreview: string;
  latencyMs: number;
  ok: boolean;
}

export interface TaskPreset {
  task: HfTask;
  label: string;
  projectTitle: string;
  projectDescription: string;
  recommendedModel: string;
  sampleInputs: Array<{ title: string; input: string; secondInput?: string }>;
  candidateLabels?: string[];
  batchSeed: BatchItem[];
}
