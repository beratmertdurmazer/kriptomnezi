import { env, pipeline } from '@huggingface/transformers';

// Always load quantized ONNX weights from Hugging Face CDN and cache permanently in browser Cache API.
// Audio NEVER leaves the user's device.
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'Xenova/whisper-base';

type AsrPipeline = (
  audio: Float32Array,
  options?: Record<string, unknown>
) => Promise<{ text?: string } | Array<{ text?: string }>>;

let cachedTranscriber: AsrPipeline | null = null;
let loadingPromise: Promise<AsrPipeline> | null = null;

async function getTranscriber(): Promise<AsrPipeline> {
  if (cachedTranscriber) return cachedTranscriber;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const fileProgress: Record<string, number> = {};

    const pipe = (await pipeline('automatic-speech-recognition', MODEL_ID, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: {
        status?: string;
        file?: string;
        progress?: number;
      }) => {
        if (info.status === 'progress' && info.file && typeof info.progress === 'number') {
          fileProgress[info.file] = info.progress;
          const values = Object.values(fileProgress);
          const avg = Math.round(
            values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length)
          );
          self.postMessage({
            type: 'progress',
            percent: Math.min(99, Math.max(1, avg)),
            phase: 'downloading',
          });
        } else if (info.status === 'ready') {
          self.postMessage({ type: 'progress', percent: 100, phase: 'ready' });
        }
      },
    })) as unknown as AsrPipeline;

    cachedTranscriber = pipe;
    return pipe;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

self.addEventListener('message', async (event: MessageEvent) => {
  const { id, type, audio } = event.data as {
    id: number;
    type: string;
    audio?: Float32Array;
  };

  if (type !== 'transcribe' || !audio) return;

  try {
    self.postMessage({ id, type: 'status', phase: 'loading' });
    const transcriber = await getTranscriber();

    self.postMessage({ id, type: 'status', phase: 'transcribing' });
    const output = await transcriber(audio, {
      language: 'turkish',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    });

    const rawText = Array.isArray(output)
      ? output.map((o) => o.text ?? '').join(' ')
      : (output?.text ?? '');

    self.postMessage({
      id,
      type: 'result',
      text: rawText.trim(),
    });
  } catch (err) {
    self.postMessage({
      id,
      type: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Yerel ses çözümleme sırasında bir hata oluştu.',
    });
  }
});
