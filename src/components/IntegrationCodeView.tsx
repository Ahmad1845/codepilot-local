import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { HfModelMetadata, HfTask } from '../types/hf';

interface IntegrationCodeViewProps {
  modelId: string;
  task: HfTask;
  metadata: HfModelMetadata | null;
}

type CodeLang = 'ollama' | 'python-peft' | 'typescript' | 'curl';

export const IntegrationCodeView: React.FC<IntegrationCodeViewProps> = ({ modelId, task, metadata }) => {
  const defaultTab: CodeLang = metadata?.gguf ? 'ollama' : metadata?.adapterConfig ? 'python-peft' : 'typescript';
  const [lang, setLang] = useState<CodeLang>(defaultTab);
  const [copied, setCopied] = useState(false);

  const snippet = buildSnippet(lang, modelId, task, metadata);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">Backend &amp; Local Runner Snippets</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">Production Code Snippets</h1>
          <p className="text-sm text-slate-600 mt-1">
            Ready-to-run snippets for <span className="font-mono text-slate-800">{modelId}</span> across Ollama
            (GGUF), Python PEFT/Transformers, Node.js, and cURL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {(
            [
              { id: 'ollama', label: 'Ollama / GGUF' },
              { id: 'python-peft', label: 'Python (PEFT / HF)' },
              { id: 'typescript', label: 'TypeScript (Node)' },
              { id: 'curl', label: 'cURL' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLang(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
          <span className="text-xs font-mono text-slate-600">
            {task} &middot; {modelId}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Snippet' : 'Copy Code'}</span>
          </button>
        </div>
        <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
          {snippet}
        </pre>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
        <h2 className="text-sm font-semibold text-slate-900">How this app connects safely</h2>
        <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
          Your browser never reads <span className="font-mono text-slate-800">HF_TOKEN</span> directly. Server-side
          calls go through <span className="font-mono text-slate-800">/api/hf/infer</span> with your server secret,
          while local GGUF inference connects straight from your browser to{' '}
          <span className="font-mono text-slate-800">http://localhost:11434</span>.
        </p>
      </div>
    </div>
  );
};

function buildSnippet(
  lang: CodeLang,
  modelId: string,
  task: HfTask,
  metadata: HfModelMetadata | null,
): string {
  if (lang === 'ollama') {
    return `# 1. Run your Hugging Face GGUF model locally with Ollama (CORS enabled for web apps):
OLLAMA_ORIGINS="*" ollama serve
ollama run hf.co/${modelId}

# 2. Call it from Node.js / TypeScript using the OpenAI-compatible local API:
const response = await fetch("http://localhost:11434/v1/chat/completions", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    model: "hf.co/${modelId}",
    messages: [
      { role: "system", content: "You are CodePilot, a concise coding assistant." },
      { role: "user", content: "Write a generic TypeScript debounce function." }
    ],
    temperature: 0.4,
    max_tokens: 320,
  }),
});

const data = await response.json();
console.log(data.choices?.[0]?.message?.content);`;
  }

  if (lang === 'python-peft') {
    const adapter = metadata?.adapterConfig;
    if (adapter && adapter.base_model_name_or_path) {
      return `# Load your base model + fine-tuned LoRA adapter from Hugging Face subfolder
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import PeftModel

base_model_id = ${JSON.stringify(adapter.base_model_name_or_path)}
adapter_repo = ${JSON.stringify(modelId)}
adapter_subfolder = ${JSON.stringify(adapter.subfolder)}

tokenizer = AutoTokenizer.from_pretrained(adapter_repo, subfolder=adapter_subfolder)
base_model = AutoModelForCausalLM.from_pretrained(base_model_id, device_map="auto")
model = PeftModel.from_pretrained(base_model, adapter_repo, subfolder=adapter_subfolder)

messages = [
    {"role": "system", "content": "You are CodePilot, a concise coding assistant."},
    {"role": "user", "content": "Write a TypeScript debounce function."}
]
prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
outputs = model.generate(**inputs, max_new_tokens=256)
print(tokenizer.decode(outputs[0], skip_special_tokens=True))`;
    }

    return `import os
from huggingface_hub import InferenceClient

client = InferenceClient(
    provider="hf-inference",
    api_key=os.environ["HF_TOKEN"],
)

completion = client.chat.completions.create(
    model="${modelId}",
    messages=[{"role": "user", "content": "Write a TypeScript debounce function."}],
    max_tokens=256,
)
print(completion.choices[0].message.content)`;
  }

  if (lang === 'typescript') {
    const isChat = task === 'conversational';
    if (isChat) {
      return `// Dedicated Hugging Face Endpoint or HF Router (server-side Express)
const ENDPOINT_URL = process.env.HF_ENDPOINT_URL
  ?? "https://router.huggingface.co/v1/chat/completions";

const response = await fetch(ENDPOINT_URL, {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${process.env.HF_TOKEN}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model: ${JSON.stringify(modelId)},
    messages: [
      { role: "system", content: "You are CodePilot, a concise coding assistant." },
      { role: "user", content: "Write a generic TypeScript debounce function." }
    ],
    max_tokens: 320,
    temperature: 0.4,
  }),
});

const data = await response.json();
console.log(data.choices?.[0]?.message?.content);`;
    }

    return `// Server-side Node / Express call to Hugging Face Serverless Inference Router
const response = await fetch(
  "https://router.huggingface.co/hf-inference/models/${modelId}",
  {
    method: "POST",
    headers: {
      "Authorization": \`Bearer \${process.env.HF_TOKEN}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: "The updated invoice export saved our finance team four hours this week.",
      options: { wait_for_model: true }
    }),
  }
);

const result = await response.json();
console.log(result);`;
  }

  return `# Call your local Ollama runner or Hugging Face Endpoint via cURL
curl http://localhost:11434/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "hf.co/${modelId}",
    "messages": [{"role": "user", "content": "Write a TypeScript debounce function."}],
    "max_tokens": 256
  }'`;
}
