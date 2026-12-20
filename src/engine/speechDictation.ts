/**
 * Cross-browser Turkish (tr-TR) Web Speech API Dictation helper.
 * Uses continuous = false + safe auto-restart loop so iOS Safari and Chrome both work cleanly.
 */

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechDictationSupported(): boolean {
  return getSpeechCtor() !== null;
}

export class TurkishDictationController {
  private recognition: SpeechRecognitionLike | null = null;
  private wantListening = false;

  public start(callbacks: {
    onFinalText: (chunk: string) => void;
    onInterimText?: (chunk: string) => void;
    onStateChange: (listening: boolean) => void;
    onError?: (msg: string) => void;
  }): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onError?.('Bu tarayıcı sesle dikteyi desteklemiyor; yazarak devam edebilirsin.');
      return false;
    }

    this.wantListening = true;
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = false; // Safer across iOS Safari & Android Chrome
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      callbacks.onStateChange(true);
    };

    rec.onresult = (event) => {
      let interim = '';
      let finalStr = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? '';
        if (res.isFinal) finalStr += txt;
        else interim += txt;
      }
      if (interim) callbacks.onInterimText?.(interim);
      if (finalStr.trim()) {
        callbacks.onInterimText?.('');
        callbacks.onFinalText(finalStr.trim());
      }
    };

    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        this.wantListening = false;
        callbacks.onStateChange(false);
        callbacks.onError?.(
          'Mikrofon izni verilmedi veya güvenli HTTPS bağlantısı gerekiyor. Yazarak devam edebilirsin.'
        );
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        callbacks.onError?.('Ses algılamada geçici kesinti oldu.');
      }
    };

    rec.onend = () => {
      if (this.wantListening) {
        try {
          rec.start();
        } catch {
          this.wantListening = false;
          callbacks.onStateChange(false);
        }
      } else {
        callbacks.onStateChange(false);
      }
    };

    this.recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      this.wantListening = false;
      callbacks.onStateChange(false);
      return false;
    }
  }

  public stop(): void {
    this.wantListening = false;
    try {
      this.recognition?.stop();
    } catch {
      // ignore
    }
    this.recognition = null;
  }
}
