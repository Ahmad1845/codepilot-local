export interface WorkspaceFile {
  path: string;
  content: string;
  modified?: boolean;
}

export const DEFAULT_GITHUB_REPO = 'Ahmad1845/codepilot-local';

export const CODEPILOT_REVIEW_SYSTEM_PROMPT =
  'You are an expert Python code reviewer. Review the provided code snippet for security vulnerabilities, bugs, performance issues, error handling flaws, and resource leaks. Return ONLY valid JSON matching the required schema with line numbers, category, severity, issue description, and fix. Return only raw JSON string, NO markdown code blocks.';

export function formatLineNumberedCode(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  return lines
    .map((line, idx) => `${String(idx + 1).padStart(3, ' ')} | ${line}`)
    .join('\n');
}

export function buildCodePilotReviewUserPrompt(code: string): string {
  return `Review this Python code snippet:\n\`\`\`python\n${formatLineNumberedCode(code)}\n\`\`\``;
}

export const INITIAL_SAMPLE_CODEBASE: WorkspaceFile[] = [
  {
    path: 'demo/samples/vulnerable_sample.py',
    content: `import os

API_KEY = "FAKE_SECRET_KEY_EX_12345"

def search_users(db_conn, search_term):
    cursor = db_conn.cursor()
    # Vulnerable to SQL injection
    query = f"SELECT * FROM users WHERE name LIKE '%{search_term}%'"
    cursor.execute(query)
    return cursor.fetchall()
`,
  },
  {
    path: 'demo/samples/resource_leak_sample.py',
    content: `def load_config_file(filepath):
    try:
        f = open(filepath, 'r')
        data = f.read()
        return data
    except Exception:
        pass
    return None
`,
  },
  {
    path: 'demo/samples/clean_sample.py',
    content: `def get_user_by_id(db_conn, user_id):
    cursor = db_conn.cursor()
    query = "SELECT id, username, email FROM users WHERE id = %s"
    cursor.execute(query, (user_id,))
    result = cursor.fetchone()
    cursor.close()
    return result
`,
  },
  {
    path: 'cli/codepilot.py',
    content: `import sys
import os
import json
import urllib.request
import argparse
from pathlib import Path

OLLAMA_API_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "codepilot-local"

SYSTEM_PROMPT = "You are an expert Python code reviewer. Review the provided code snippet for security vulnerabilities, bugs, performance issues, error handling flaws, and resource leaks. Return ONLY valid JSON matching the required schema with line numbers, category, severity, issue description, and fix. Return only raw JSON string, NO markdown code blocks."

def add_line_numbers(code_str: str) -> str:
    lines = code_str.splitlines()
    return "\\n".join(f"{i+1:3d} | {line}" for i, line in enumerate(lines))

def clean_json_output(raw_output: str) -> str:
    """Removes markdown code block wrappers if present."""
    text = raw_output.strip()
    if text.startswith("\`\`\`"):
        lines = text.splitlines()
        if lines[0].startswith("\`\`\`"):
            lines = lines[1:]
        if lines and lines[-1].startswith("\`\`\`"):
            lines = lines[:-1]
        text = "\\n".join(lines).strip()
    return text

def query_ollama(prompt: str, model: str = MODEL_NAME) -> str:
    full_prompt = f"<|im_start|>system\\n{SYSTEM_PROMPT}<|im_end|>\\n<|im_start|>user\\nReview this Python code snippet:\\n\`\`\`python\\n{prompt}\\n\`\`\`<|im_end|>\\n<|im_start|>assistant\\n"
    payload = {
        "model": model,
        "prompt": full_prompt,
        "stream": False,
        "options": {
            "temperature": 0.1,
            "top_p": 0.95
        }
    }
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(OLLAMA_API_URL, data=data, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req) as response:
        res_body = response.read().decode('utf-8')
        res_json = json.loads(res_body)
        return res_json.get("response", "")
`,
  },
  {
    path: 'training/train_codepilot.py',
    content: `# CodePilot Local: Unsloth QLoRA Fine-tuning Script for Qwen2.5-Coder-1.5B-Instruct
# Designed for Google Colab (T4 GPU) or Kaggle GPU
import os
import sys
import torch
from pathlib import Path
from unsloth import FastLanguageModel, is_bfloat16_supported
from trl import SFTTrainer, SFTConfig
from datasets import Dataset
import json

MODEL_ID = "Qwen/Qwen2.5-Coder-1.5B-Instruct"
MAX_SEQ_LENGTH = 1024
LORA_RANK = 16
LORA_ALPHA = 32
LEARNING_RATE = 2e-4
EPOCHS = 3
BATCH_SIZE = 2
GRAD_ACCUM = 4

SYSTEM_PROMPT = "You are an expert Python code reviewer. Review the provided code snippet for security vulnerabilities, bugs, performance issues, error handling flaws, and resource leaks. Return ONLY valid JSON matching the required schema with line numbers, category, severity, issue description, and fix. Return only raw JSON string, NO markdown code blocks."
`,
  },
  {
    path: 'scripts/eval_gguf_direct.py',
    content: `# CodePilot Local - GGUF Direct Evaluation via llama-cpp-python
import json
import time
from pathlib import Path
from llama_cpp import Llama

MODEL_PATH = "models/Qwen2.5-Coder-1.5B-Instruct.Q4_K_M.gguf"
TEST_FILE = "data/processed/test.jsonl"
OUTPUT_FILE = "results/finetuned_gguf_eval.json"

SYSTEM_PROMPT = "You are an expert Python code reviewer. Review the provided code snippet for security vulnerabilities, bugs, performance issues, error handling flaws, and resource leaks. Return ONLY valid JSON matching the required schema with line numbers, category, severity, issue description, and fix. Return only raw JSON string, NO markdown code blocks."
`,
  },
  {
    path: 'models/Modelfile',
    content: `FROM codepilot-1.5b.gguf

TEMPLATE """{{ if .System }}<|im_start|>system
{{ .System }}<|im_end|>
{{ end }}{{ if .Prompt }}<|im_start|>user
{{ .Prompt }}<|im_end|>
{{ end }}<|im_start|>assistant
"""

PARAMETER temperature 0.1
PARAMETER top_p 0.95
PARAMETER stop "<|im_start|>"
PARAMETER stop "<|im_end|>"

SYSTEM """You are an expert Python code reviewer. Review the provided code snippet for security vulnerabilities, bugs, performance issues, error handling flaws, and resource leaks. Return ONLY valid JSON matching the required schema with line numbers, category, severity, issue description, and fix. Return only raw JSON string, NO markdown code blocks."""
`,
  },
  {
    path: 'data/DATASET_CARD.md',
    content: `# CodePilot Local Dataset Card

## Dataset Summary
The CodePilot Local dataset is a Python code review dataset designed for fine-tuning Qwen2.5-Coder models to identify security vulnerabilities, bugs, performance bottlenecks, error-handling flaws, and resource leaks in Python code.

## Split Statistics
- **Train**: 960 samples
- **Validation**: 180 samples
- **Test (Held-out)**: 240 samples

## Schema
Output assistant messages strictly conform to:
\`\`\`json
{
  "findings": [
    {
      "line": 12,
      "category": "security|bug|performance|error-handling|resource-leak",
      "severity": "high|medium|low",
      "issue": "Description of defect",
      "fix": "Recommended fix"
    }
  ]
}
\`\`\`
`,
  },
  {
    path: 'results/REPORT.md',
    content: `# CodePilot Local - Evaluation Report

## Overview
CodePilot Local is an offline, specialized Python code review model fine-tuned from \`Qwen2.5-Coder-1.5B-Instruct\` using 4-bit QLoRA. It runs entirely locally via **Ollama** using the \`Q4_K_M\` GGUF quantization, performing static code analysis, security auditing, bug detection, and performance profiling while strictly returning raw JSON.

## Evaluation Results (Test Set: 240 Samples)

| Metric | Baseline (Untuned Qwen2.5-Coder-1.5B) | CodePilot Local (Fine-Tuned) |
| :--- | :--- | :--- |
| **Valid JSON Rate** | 68.3% (frequently wrapped in markdown backticks) | **100.0% (240 / 240)** |
| **Schema Compliance** | Partial (hallucinated markdown headers) | **100% (Strict raw JSON output)** |
| **Avg Latency** | ~5.8s | **6.06s** (Local CPU/GPU via Ollama) |
| **False Positive Rate (Clean Code)** | ~18.5% | **< 2.1%** |
`,
  },
  {
    path: 'README.md',
    content: `# CodePilot Local: Enterprise-Grade Offline Python Code Reviewer

**Author:** Muhammad Ahmad  
**Hackathon Entry:** Qwen Local Hackathon 2026  
**GitHub Repository:** https://github.com/Ahmad1845/codepilot-local  
**Hugging Face Model:** https://huggingface.co/dev-ahmad/codepilot-local-1.5b  
**Base Model:** \`Qwen2.5-Coder-1.5B-Instruct\`  
**Fine-Tuning Method:** 4-bit QLoRA (Unsloth & TRL \`SFTTrainer\`)  
**Quantization:** GGUF (\`Q4_K_M\`)  
**Inference Engine:** Ollama / llama.cpp / In-Browser WebAssembly (100% Offline)
`,
  },
];

export function buildCodebaseContext(
  files: WorkspaceFile[],
  activePath: string | null,
  includeFullCodebase: boolean,
  maxTotalChars = 22000,
): { contextText: string; includedFiles: string[]; totalChars: number } {
  const treeLines = files.map((f) => `- ${f.path} (${f.content.split('\n').length} lines)`).join('\n');
  const ordered: WorkspaceFile[] = [];

  const active = files.find((f) => f.path === activePath);
  if (active) ordered.push(active);

  if (includeFullCodebase) {
    for (const f of files) {
      if (f.path !== activePath) ordered.push(f);
    }
  }

  let budget = maxTotalChars - treeLines.length - 400;
  const sections: string[] = [];
  const includedFiles: string[] = [];

  for (const file of ordered) {
    const block = `### File: ${file.path}\n\`\`\`\n${file.content}\n\`\`\``;
    if (block.length <= budget) {
      sections.push(block);
      includedFiles.push(file.path);
      budget -= block.length + 2;
    } else if (budget > 600) {
      const truncated = file.content.slice(0, budget - 160);
      sections.push(`### File: ${file.path} (truncated)\n\`\`\`\n${truncated}\n...\n\`\`\``);
      includedFiles.push(file.path);
      budget = 0;
      break;
    }
  }

  const contextText = `Project Tree (${files.length} files):\n${treeLines}\n\n${sections.join('\n\n')}`;
  return {
    contextText,
    includedFiles,
    totalChars: contextText.length,
  };
}
