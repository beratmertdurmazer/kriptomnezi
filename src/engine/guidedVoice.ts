/**
 * Calm Turkish (tr-TR) Guided Voice wrapper using browser speechSynthesis.
 * Gracefully degrades when speech synthesis is unavailable.
 */

export function isGuidedVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

class GuidedVoiceController {
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.stop();
    }
  }

  public stop(): void {
    if (!isGuidedVoiceSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  public speak(text: string): void {
    if (!this.enabled || !isGuidedVoiceSupported() || !text.trim()) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'tr-TR';
      utter.rate = 0.88;
      utter.pitch = 0.96;
      utter.volume = 0.92;

      const voices = window.speechSynthesis.getVoices();
      const trVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('tr')) ??
        voices.find((v) => v.lang.toLowerCase().includes('tr'));
      if (trVoice) {
        utter.voice = trVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis errors
    }
  }
}

export const guidedVoice = new GuidedVoiceController();
