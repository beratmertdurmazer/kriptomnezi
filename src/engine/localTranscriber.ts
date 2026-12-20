/**
 * 100% Client-Side Local Turkish Speech-to-Text Engine (Whisper Base Quantized via Web Worker).
 * - Decodes any browser-recorded audio (WebM/Opus, MP4/AAC, OGG) into 16kHz mono PCM Float32Array.
 * - Runs inference completely inside the user's browser via WebAssembly (zero server audio upload!).
 * - Downloads the quantized model once into browser Cache Storage, then works offline forever.
 */

export interface TranscribeProgress {
  phase: 'decoding' | 'downloading' | 'loading' | 'transcribing';
  percent?: number;
}

const TARGET_SAMPLE_RATE = 16000;

let workerInstance: Worker | null = null;
let requestCounter = 0;

function getWorker(): Worker {
  if (!workerInstance) {
    workerInstance = new Worker(new URL('./whisperWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

/**
 * Decodes an audio Data URL into a 16kHz mono Float32Array suitable for Whisper.
 */
async function decodeAudioTo16kMono(dataUrl: string): Promise<Float32Array> {
  const response = await fetch(dataUrl);
  const arrayBuffer = await response.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const decodeCtx = new AudioCtx();
  try {
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    const duration = decoded.duration;
    const targetLength = Math.max(1, Math.ceil(duration * TARGET_SAMPLE_RATE));

    // Resample & mix down to 16kHz mono cleanly via OfflineAudioContext
    const offline = new OfflineAudioContext(1, targetLength, TARGET_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    return new Float32Array(rendered.getChannelData(0));
  } finally {
    await decodeCtx.close().catch(() => {});
  }
}

export async function transcribeVoiceMemoLocally(
  dataUrl: string,
  onProgress?: (p: TranscribeProgress) => void
): Promise<string> {
  onProgress?.({ phase: 'decoding' });
  const pcm16k = await decodeAudioTo16kMono(dataUrl);

  return new Promise<string>((resolve, reject) => {
    const worker = getWorker();
    const id = ++requestCounter;

    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as {
        id?: number;
        type: string;
        percent?: number;
        phase?: string;
        text?: string;
        message?: string;
      };

      if (msg.type === 'progress') {
        onProgress?.({
          phase: msg.phase === 'downloading' ? 'downloading' : 'loading',
          percent: msg.percent,
        });
        return;
      }

      if (msg.id !== id) return;

      if (msg.type === 'status') {
        onProgress?.({
          phase: msg.phase === 'transcribing' ? 'transcribing' : 'loading',
        });
        return;
      }

      if (msg.type === 'result') {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        resolve((msg.text ?? '').trim());
        return;
      }

      if (msg.type === 'error') {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        reject(new Error(msg.message || 'Ses metne çevrilemedi.'));
      }
    };

    const handleError = (err: ErrorEvent) => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      reject(new Error(err.message || 'Yerel ses işçisi başlatılamadı.'));
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    // Transfer the Float32Array buffer cleanly to the worker (zero-copy)
    worker.postMessage({ id, type: 'transcribe', audio: pcm16k }, [pcm16k.buffer]);
  });
}
