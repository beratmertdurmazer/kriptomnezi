import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  Feather,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { ExcavationSeed } from '../types';

interface Props {
  onLaunchExcavation: (seed: ExcavationSeed) => void;
  onClose: () => void;
}

interface JungTrial {
  stimulus: string;
  response: string;
  hesitationMs: number; // time until first keystroke (pure cognitive hesitation, independent of typing speed!)
  skipped: boolean;
}

// 12 classic Jungian / childhood relational trigger words
const JUNG_WORDS = [
  'KAPI',
  'BEKLEMEK',
  'KARANLIK',
  'SES',
  'EV',
  'YALNIZ',
  'DOKUNMAK',
  'SOFRA',
  'GİZLİ',
  'PENCERE',
  'GİTMEK',
  'GÜVEN',
];

function computeMedian(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[m - 1] + sorted[m]) / 2)
    : Math.round(sorted[m]);
}

export const JungAssociationModal: React.FC<Props> = ({
  onLaunchExcavation,
  onClose,
}) => {
  const [stage, setStage] = useState<'intro' | 'running' | 'report'>('intro');
  const [idx, setIdx] = useState(0);
  const [inputVal, setInputVal] = useState('');
  const [trials, setTrials] = useState<JungTrial[]>([]);

  const wordShownAtRef = useRef<number>(0);
  const firstKeyAtRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const startTest = () => {
    setTrials([]);
    setIdx(0);
    setInputVal('');
    wordShownAtRef.current = performance.now();
    firstKeyAtRef.current = null;
    setStage('running');
    setTimeout(() => inputRef.current?.focus(), 40);
  };

  const handleInputChange = (val: string) => {
    if (firstKeyAtRef.current === null && val.trim().length > 0) {
      firstKeyAtRef.current = performance.now();
    }
    setInputVal(val);
  };

  const commitTrial = (skipped = false) => {
    const now = performance.now();
    const rawHesitation =
      !skipped && firstKeyAtRef.current !== null
        ? firstKeyAtRef.current - wordShownAtRef.current
        : now - wordShownAtRef.current;

    const entry: JungTrial = {
      stimulus: JUNG_WORDS[idx],
      response: skipped ? '' : inputVal.trim(),
      hesitationMs: Math.max(180, Math.round(rawHesitation)),
      skipped: skipped || !inputVal.trim(),
    };

    const nextTrials = [...trials, entry];
    setTrials(nextTrials);
    setInputVal('');
    firstKeyAtRef.current = null;

    if (idx + 1 < JUNG_WORDS.length) {
      setIdx(idx + 1);
      wordShownAtRef.current = performance.now();
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setStage('report');
    }
  };

  const analysis = useMemo(() => {
    if (trials.length === 0) return null;
    const med = computeMedian(trials.map((t) => t.hesitationMs));
    const maxMs = Math.max(...trials.map((t) => t.hesitationMs), 1000);

    // Jung's Complex Indicators: noticeable hesitation spike (>= 1.30x median) or skip/block
    const ranked = [...trials]
      .map((t) => ({
        ...t,
        ratio: med > 0 ? t.hesitationMs / med : 1,
        isComplex: t.skipped || (med > 0 && t.hesitationMs >= med * 1.32),
      }))
      .sort((a, b) => {
        if (a.skipped !== b.skipped) return a.skipped ? -1 : 1;
        return b.hesitationMs - a.hesitationMs;
      });

    const topKnots = ranked.slice(0, 3);
    return { medianMs: med, maxMs, ranked, topKnots };
  }, [trials]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Jung Kelime Çağrışım Kompleks Testi"
      onClick={onClose}
    >
      <div className="modal-sheet jung-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="soft-pill sage">
              <Brain size={13} /> C. G. Jung (1904) · Kelime Çağrışım Deneyi
            </span>
            <h2>Bilinçdışı Duraksama Radarın</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </header>

        {stage === 'intro' && (
          <div className="view-stack" style={{ gap: 14 }}>
            <p className="step-sub" style={{ margin: 0 }}>
              Carl Gustav Jung, bastırılmış anıların kendini <strong>istemsiz milisaniyelik duraksamalarla</strong> ele verdiğini keşfetti. Karşına 12 kelime çıkacak:
            </p>
            <div className="jung-rules">
              <div>
                <strong>1. Düşünmeden yaz:</strong> Ekrandaki kelimeyi görür görmez aklına düşen{' '}
                <em>ilk tek kelimeyi</em> yazıp <kbd>Enter</kbd>&apos;a bas.
              </div>
              <div>
                <strong>2. İlk tuş gecikmesi ölçülür:</strong> Yazma hızın değil, ilk harfe basana
                kadar geçen <strong>zihinsel duraksama (ms)</strong> ölçülür.
              </div>
              <div>
                <strong>3. Gizli düğümler açığa çıkar:</strong> 45 saniye sonunda zihninin en çok
                takıldığı 3 kelimeyi görüp tek tıkla derin kazıya geçebilirsin.
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-subtle" onClick={onClose}>
                Vazgeç
              </button>
              <button type="button" className="btn-primary btn-lg" onClick={startTest}>
                <Play size={16} fill="currentColor" />
                <span>45 sn Jung Testini Başlat</span>
              </button>
            </div>
          </div>
        )}

        {stage === 'running' && (
          <div className="jung-running fade-in" key={`jung-${idx}`}>
            <div className="section-header-row" style={{ width: '100%' }}>
              <span className="soft-pill mono-num">
                {idx + 1} / {JUNG_WORDS.length}
              </span>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Aklına düşen ilk kelimeyi hemen yaz → Enter
              </span>
            </div>

            <div className="progress-bar" style={{ borderRadius: 4, overflow: 'hidden' }}>
              <div
                className="progress-bar-fill"
                style={{ width: `${Math.round(((idx + 1) / JUNG_WORDS.length) * 100)}%` }}
              />
            </div>

            <div className="jung-stimulus-box">
              <span className="jung-word">{JUNG_WORDS[idx]}</span>
            </div>

            <form
              className="jung-input-form"
              onSubmit={(e) => {
                e.preventDefault();
                commitTrial(false);
              }}
            >
              <input
                ref={inputRef}
                type="text"
                className="text-input"
                autoComplete="off"
                autoCorrect="off"
                placeholder="İlk aklına gelen kelime..."
                value={inputVal}
                onChange={(e) => handleInputChange(e.target.value)}
              />
              <div className="section-header-row">
                <button
                  type="button"
                  className="btn-subtle btn-sm"
                  onClick={() => commitTrial(true)}
                >
                  Donakaldım / Geç
                </button>
                <button type="submit" className="btn-primary btn-sm" disabled={!inputVal.trim()}>
                  <span>Sonraki</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </div>
        )}

        {stage === 'report' && analysis && (
          <div className="view-stack fade-in" style={{ gap: 16 }}>
            <div className="jung-summary-banner">
              <div className="section-header-row">
                <span className="soft-pill amber">
                  <Sparkles size={13} /> En Güçlü 3 Duraksama Sinyali (Kompleks Göstergesi)
                </span>
                <span className="mono-num" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Medyan tepki: {(analysis.medianMs / 1000).toFixed(2)} sn
                </span>
              </div>
              <p style={{ margin: '6px 0 12px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Aşağıdaki kelimelerde zihnin normal hızına göre belirgin biçimde duraksadı veya
                kilitlendi. Birine dokunup doğrudan o noktadan güvenli anı kazısına başlayabilirsin:
              </p>

              <div className="jung-knots-grid">
                {analysis.topKnots.map((k) => (
                  <div key={k.stimulus} className="jung-knot-card">
                    <div className="section-header-row">
                      <strong>{k.stimulus}</strong>
                      <span className="soft-pill amber mono-num">
                        {k.skipped ? 'Blokaj' : `${(k.hesitationMs / 1000).toFixed(2)} sn`}
                      </span>
                    </div>
                    <span className="jung-knot-resp">
                      {k.response ? `→ ${k.response}` : '→ (kelime gelmedi / donakalma)'}
                    </span>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={() =>
                        onLaunchExcavation({
                          triggerCue: k.response ? `${k.stimulus} → ${k.response}` : k.stimulus,
                          associationChain: k.response ? [k.stimulus, k.response] : [k.stimulus],
                        })
                      }
                    >
                      <Feather size={13} /> Bu Düğümü Kaz
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* FULL 12-WORD REACTION TIME PROFILE */}
            <div>
              <span className="section-label" style={{ marginBottom: 8 }}>
                <Activity size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Tüm tepki profili (ilk harfe basma süresi)
              </span>
              <div className="jung-bars-list">
                {trials.map((t) => {
                  const pct = Math.max(8, Math.round((t.hesitationMs / analysis.maxMs) * 100));
                  const isHigh = t.skipped || t.hesitationMs >= analysis.medianMs * 1.32;
                  return (
                    <div key={t.stimulus} className="jung-bar-row">
                      <span className="jung-bar-word">{t.stimulus}</span>
                      <div className="jung-bar-track">
                        <div
                          className={`jung-bar-fill ${isHigh ? 'spike' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="jung-bar-ms mono-num">
                        {(t.hesitationMs / 1000).toFixed(2)}s
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-subtle btn-sm" onClick={startTest}>
                <RotateCcw size={14} /> Tekrar Yap
              </button>
              <button type="button" className="btn-secondary btn-sm" onClick={onClose}>
                Kapat
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
