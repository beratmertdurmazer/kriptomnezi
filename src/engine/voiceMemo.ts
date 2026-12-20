/**
 * 100% Offline Local Voice Memo Recorder (MediaRecorder + Web Audio live level meter).
 * Works across Chrome, Safari (iOS & macOS), Firefox, Brave, Arc, and embedded webviews
 * with zero external server or cloud speech dependency.
 */

export interface VoiceMemoResult {
  dataUrl: string;
  durationSec: number;
  mimeType: string;
}

export function isVoiceMemoSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Ses kaydı okunamadı.'));
    reader.readAsDataURL(blob);
  });
}

export class LocalVoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAt = 0;
  private audioCtx: AudioContext | null = null;
  private rafId: number | null = null;
  private mimeType = '';
  private active = false;

  public async start(callbacks: {
    onLevel?: (bars: number[]) => void;
    onTick?: (elapsedSec: number) => void;
    onError?: (msg: string) => void;
  }): Promise<boolean> {
    if (!isVoiceMemoSupported()) {
      callbacks.onError?.('Bu tarayıcı mikrofon kaydını desteklemiyor.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.stream = stream;
      this.chunks = [];
      this.mimeType = pickSupportedMimeType();

      const options: MediaRecorderOptions = this.mimeType
        ? { mimeType: this.mimeType, audioBitsPerSecond: 32000 }
        : { audioBitsPerSecond: 32000 };

      const recorder = new MediaRecorder(stream, options);
      this.recorder = recorder;
      this.startedAt = Date.now();
      this.active = true;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      recorder.start(250);
      this.startVisualizer(stream, callbacks.onLevel, callbacks.onTick);
      return true;
    } catch {
      this.cleanup();
      callbacks.onError?.(
        'Mikrofona erişilemedi. Tarayıcı adres çubuğundan mikrofon izni verip tekrar deneyebilirsin.'
      );
      return false;
    }
  }

  private startVisualizer(
    stream: MediaStream,
    onLevel?: (bars: number[]) => void,
    onTick?: (elapsedSec: number) => void
  ): void {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastTick = -1;

      const loop = () => {
        if (!this.active) return;
        analyser.getByteFrequencyData(data);

        if (onLevel) {
          // Sample 9 pleasant frequency bands for organic voice wave bars
          const indices = [1, 2, 3, 4, 6, 8, 10, 12, 15];
          const bars = indices.map((idx) => {
            const v = (data[idx] ?? 0) / 255;
            return Math.max(0.14, Math.min(1, v * 1.45));
          });
          onLevel(bars);
        }

        if (onTick) {
          const sec = Math.floor((Date.now() - this.startedAt) / 1000);
          if (sec !== lastTick) {
            lastTick = sec;
            onTick(sec);
          }
        }

        this.rafId = window.requestAnimationFrame(loop);
      };

      this.rafId = window.requestAnimationFrame(loop);
    } catch {
      // Fallback timer if AudioContext fails
      const loop = () => {
        if (!this.active) return;
        const sec = Math.floor((Date.now() - this.startedAt) / 1000);
        onTick?.(sec);
        this.rafId = window.requestAnimationFrame(loop);
      };
      this.rafId = window.requestAnimationFrame(loop);
    }
  }

  public stop(): Promise<VoiceMemoResult | null> {
    if (!this.recorder || !this.active) {
      this.cleanup();
      return Promise.resolve(null);
    }

    this.active = false;
    const rec = this.recorder;
    const durationSec = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
    const mime = this.mimeType || rec.mimeType || 'audio/webm';

    return new Promise((resolve) => {
      rec.onstop = async () => {
        try {
          const blob = new Blob(this.chunks, { type: mime });
          if (blob.size < 200) {
            this.cleanup();
            resolve(null);
            return;
          }
          const dataUrl = await blobToDataUrl(blob);
          this.cleanup();
          resolve({ dataUrl, durationSec, mimeType: mime });
        } catch {
          this.cleanup();
          resolve(null);
        }
      };

      try {
        rec.stop();
      } catch {
        this.cleanup();
        resolve(null);
      }
    });
  }

  public cancel(): void {
    this.active = false;
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
    this.cleanup();
  }

  private cleanup(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.recorder = null;
    this.chunks = [];
  }
}
