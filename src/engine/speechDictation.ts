/**
 * Cross-browser Turkish (tr-TR) Web Speech API Dictation helper.
 * Cleanly terminates on fatal engine errors ('network', 'service-not-allowed', 'audio-capture')
 * so the UI never gets stuck in a broken restart loop and can seamlessly rely on local voice recording.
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
    onError?: (msg: string, code?: string) => void;
  }): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onError?.(
        'Canlı yazıya dökme bu tarayıcıda yok; ses kaydın yerel olarak alınıyor.',
        'unsupported'
      );
      return false;
    }

    this.wantListening = true;
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = true;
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
      const code = e.error;
      if (
        code === 'not-allowed' ||
        code === 'service-not-allowed' ||
        code === 'network' ||
        code === 'audio-capture' ||
        code === 'language-not-supported'
      ) {
        // Fatal for browser STT: stop cleanly without infinite retry loop!
        this.wantListening = false;
        callbacks.onStateChange(false);
        const msg =
          code === 'not-allowed'
            ? 'Mikrofon izni verilmedi.'
            : 'Canlı yazıya dökme servisi şu an kapalı; ses kaydın cihazına güvenle kaydediliyor.';
        callbacks.onError?.(msg, code);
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
