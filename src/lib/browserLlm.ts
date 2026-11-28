import { Wllama, type WllamaLogger } from '@wllama/wllama';

let wllamaInstance: Wllama | null = null;
let loadedSourceKey: string | null = null;
let loadedFileRef: File | null = null;
let forceCpuMode = false;
const recentNativeLogs: string[] = [];

const captureLogger: WllamaLogger = {
  debug: (...args: unknown[]) => {
    recordLog('debug', args);
  },
  log: (...args: unknown[]) => {
    recordLog('log', args);
  },
  warn: (...args: unknown[]) => {
    recordLog('warn', args);
  },
  error: (...args: unknown[]) => {
    recordLog('error', args);
  },
};

function recordLog(level: string, args: unknown[]) {
  const line = `[${level}] ${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}`;
  recentNativeLogs.push(line);
  if (recentNativeLogs.length > 30) {
    recentNativeLogs.shift();
  }
}

export function getLastNativeLogs(): string {
  return recentNativeLogs.slice(-6).join(' | ');
}

function createFreshInstance(): Wllama {
  return new Wllama(
    { default: '/wasm/wllama.wasm' },
    {
      suppressNativeLog: false,
      logger: captureLogger,
      allowOffline: true,
      skipVersionCheck: true,
    },
  );
}

export function isBrowserModelLoaded(expectedKey?: string): boolean {
  if (!wllamaInstance || !wllamaInstance.isModelLoaded()) return false;
  if (expectedKey && loadedSourceKey !== expectedKey) return false;
  return true;
}

async function resetInstance() {
  if (wllamaInstance) {
    try {
      await wllamaInstance.exit();
    } catch {
      // Ignore cleanup errors
    }
    wllamaInstance = null;
    loadedSourceKey = null;
  }
}

export async function loadBrowserGgufFromUrl(
  ggufUrl: string,
  onProgress: (loadedBytes: number, totalBytes: number) => void,
): Promise<{ webgpu: boolean; nCtx: number }> {
  if (wllamaInstance && wllamaInstance.isModelLoaded() && loadedSourceKey === ggufUrl) {
    const info = wllamaInstance.getLoadedContextInfo();
    return { webgpu: wllamaInstance.isSupportWebGPU() && !forceCpuMode, nCtx: info.n_ctx };
  }

  await resetInstance();
  loadedFileRef = null;
  recentNativeLogs.length = 0;

  const tryLoad = async (cpuOnly: boolean) => {
    const instance = createFreshInstance();
    wllamaInstance = instance;
    await instance.loadModelFromUrl(ggufUrl, {
      n_ctx: cpuOnly ? 2048 : 3072,
      n_batch: 256,
      n_ubatch: 256,
      n_parallel: 1,
      n_gpu_layers: cpuOnly ? 0 : 99999,
      kv_unified: true,
      flash_attn: cpuOnly ? false : undefined,
      warmup: false,
      useCache: true,
      progressCallback: ({ loaded, total }) => {
        onProgress(loaded, total);
      },
    });
    loadedSourceKey = ggufUrl;
    const info = instance.getLoadedContextInfo();
    return { webgpu: !cpuOnly && instance.isSupportWebGPU(), nCtx: info.n_ctx };
  };

  try {
    return await tryLoad(forceCpuMode);
  } catch (firstErr) {
    if (!forceCpuMode) {
      forceCpuMode = true;
      await resetInstance();
      try {
        return await tryLoad(true);
      } catch (retryErr) {
        await resetInstance();
        throw formatBrowserLlmError(retryErr);
      }
    }
    await resetInstance();
    throw formatBrowserLlmError(firstErr);
  }
}

export async function loadBrowserGgufFromFile(file: File): Promise<{ webgpu: boolean; nCtx: number }> {
  await resetInstance();
  loadedFileRef = file;
  recentNativeLogs.length = 0;

  const tryLoad = async (cpuOnly: boolean) => {
    const instance = createFreshInstance();
    wllamaInstance = instance;
    await instance.loadModel([file], {
      n_ctx: cpuOnly ? 2048 : 3072,
      n_batch: 256,
      n_ubatch: 256,
      n_parallel: 1,
      n_gpu_layers: cpuOnly ? 0 : 99999,
      kv_unified: true,
      flash_attn: cpuOnly ? false : undefined,
      warmup: false,
    });
    loadedSourceKey = `file:${file.name}`;
    const info = instance.getLoadedContextInfo();
    return { webgpu: !cpuOnly && instance.isSupportWebGPU(), nCtx: info.n_ctx };
  };

  try {
    return await tryLoad(forceCpuMode);
  } catch (firstErr) {
    if (!forceCpuMode) {
      forceCpuMode = true;
      await resetInstance();
      try {
        return await tryLoad(true);
      } catch (retryErr) {
        await resetInstance();
        throw formatBrowserLlmError(retryErr);
      }
    }
    await resetInstance();
    throw formatBrowserLlmError(firstErr);
  }
}

export async function runBrowserChatCompletion(params: {
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
  onToken?: (accumulatedText: string) => void;
}): Promise<string> {
  if (!wllamaInstance || !wllamaInstance.isModelLoaded()) {
    throw new Error('GGUF model is not loaded in browser yet.');
  }

  const runChat = async (instance: Wllama) => {
    let accumulated = '';
    await instance.createChatCompletion({
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: params.userPrompt },
      ],
      temperature: params.temperature,
      max_tokens: params.maxTokens,
      stream: true,
      onData: (chunk) => {
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          accumulated += delta;
          params.onToken?.(accumulated);
        }
      },
    });
    return accumulated;
  };

  const runRawChatML = async (instance: Wllama) => {
    const prompt = `<|im_start|>system\n${params.systemPrompt}<|im_end|>\n<|im_start|>user\n${params.userPrompt}<|im_end|>\n<|im_start|>assistant\n`;
    let accumulated = '';
    await instance.createCompletion({
      prompt,
      temperature: params.temperature,
      max_tokens: params.maxTokens,
      stop: ['<|im_end|>', '<|endoftext|>'],
      stream: true,
      onData: (chunk) => {
        const text = chunk.choices?.[0]?.text;
        if (text) {
          accumulated += text;
          params.onToken?.(accumulated);
        }
      },
    });
    return accumulated;
  };

  try {
    return await runChat(wllamaInstance);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isAbort = msg.includes('ABORT') || msg.includes('RuntimeError') || msg.includes('out of memory');

    // If Jinja chat template threw a non-fatal error, retry with explicit Qwen2 ChatML prompt
    if (wllamaInstance && wllamaInstance.isModelLoaded() && !isAbort) {
      try {
        return await runRawChatML(wllamaInstance);
      } catch (rawErr) {
        const rawMsg = rawErr instanceof Error ? rawErr.message : String(rawErr);
        if (rawMsg.includes('ABORT')) {
          await resetInstance();
        }
        throw formatBrowserLlmError(rawErr);
      }
    }

    // If WebGPU aborted during inference, reload in CPU-only WASM mode and retry once
    if (!forceCpuMode && loadedSourceKey) {
      const prevKey = loadedSourceKey;
      const prevFile = loadedFileRef;
      forceCpuMode = true;
      await resetInstance();
      if (prevFile) {
        await loadBrowserGgufFromFile(prevFile);
      } else if (prevKey.startsWith('http')) {
        await loadBrowserGgufFromUrl(prevKey, () => {});
      }
      if (wllamaInstance && wllamaInstance.isModelLoaded()) {
        try {
          return await runRawChatML(wllamaInstance);
        } catch (retryErr) {
          const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
          if (retryMsg.includes('ABORT')) {
            await resetInstance();
          }
          throw formatBrowserLlmError(retryErr);
        }
      }
    }

    if (isAbort) {
      await resetInstance();
    }
    throw formatBrowserLlmError(err);
  }
}

function formatBrowserLlmError(err: unknown): Error {
  const base = err instanceof Error ? err.message : String(err);
  const logs = getLastNativeLogs();
  const hint =
    base.includes('ABORT') || base.includes('out of memory')
      ? ' Browser WASM ran out of memory or WebGPU aborted in this iframe. Tip: switch Context to "Active File" for smaller prompts, or run Ollama locally ("ollama run hf.co/dev-ahmad/codepilot-local-1.5b") outside the iframe.'
      : '';
  return new Error(`${base}${hint}${logs ? ` [Logs: ${logs}]` : ''}`);
}
