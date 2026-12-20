import React, { useEffect, useRef, useState } from 'react';
import { Check, Headphones, Pause, Play, X } from 'lucide-react';
import { ambientSound } from '../engine/ambientSound';

interface Props {
  oldFragment: string;
  adultTruth: string;
  durationSec?: number;
  onComplete: () => void;
  onClose: () => void;
}

export const BilateralProcessor: React.FC<Props> = ({
  oldFragment,
  adultTruth,
  durationSec = 35,
  onComplete,
  onClose,
}) => {
  const [paceHz, setPaceHz] = useState<0.7 | 1.0>(0.7);
  const [running, setRunning] = useState(true);
  const [remaining, setRemaining] = useState(durationSec);
  const [finished, setFinished] = useState(false);

  const orbRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const paceRef = useRef(paceHz);
  paceRef.current = paceHz;

  useEffect(() => {
    void ambientSound.unlock();
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!running || finished) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setFinished(true);
          setRunning(false);
          void ambientSound.playBowlChime(293.66);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, finished]);

  // Smooth rAF horizontal oscillation with stereo-panned audio at left/right turnarounds
  useEffect(() => {
    if (!running || finished) return;
    let rafId = 0;
    let phase = 0;
    let lastTs = 0;
    let lastSide: 'left' | 'right' | null = null;

    const tick = (ts: number) => {
      const dtSec = lastTs > 0 ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      // Full left->right->left cycle runs at paceRef.current Hz
      phase += dtSec * paceRef.current * Math.PI * 2;
      const sinVal = Math.sin(phase); // -1 .. +1
      const norm = (sinVal + 1) / 2; // 0 .. 1

      if (orbRef.current && trackRef.current) {
        const trackW = trackRef.current.clientWidth;
        const orbW = 34;
        const x = norm * Math.max(0, trackW - orbW);
        orbRef.current.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
      }

      if (sinVal <= -0.94 && lastSide !== 'left') {
        lastSide = 'left';
        void ambientSound.playBilateralTone('left');
      } else if (sinVal >= 0.94 && lastSide !== 'right') {
        lastSide = 'right';
        void ambientSound.playBilateralTone('right');
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, finished]);

  const progressPct = Math.round(((durationSec - remaining) / durationSec) * 100);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Çift Yönlü Şifa İşlemi"
    >
      <div className="modal-sheet bilateral-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="soft-pill sage">
              <Headphones size={13} /> Çift Yönlü (Bilateral) İşleme · Stereo
            </span>
            <h2>Gözlerinle noktayı sakince takip et</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </header>

        <div className="bilateral-context-box">
          <span className="section-label">Aklında tuttuğun eski iz</span>
          <p className="bilateral-old">
            {oldFragment.trim()
              ? oldFragment.trim().slice(0, 140)
              : 'Yüzeye çıkan ham duyusal kırıntı'}
          </p>
        </div>

        {/* HORIZONTAL SMOOTH GLIDING TRACK */}
        <div className="bilateral-stage">
          <div className="bilateral-track" ref={trackRef}>
            <div className="bilateral-rail" />
            <div className="bilateral-orb" ref={orbRef} />
          </div>
          <div className="bilateral-meta">
            <span className="mono-num">
              {finished ? 'Tamamlandı' : `${remaining} sn kaldı`}
            </span>
            <div className="pill-group">
              <button
                type="button"
                className={`chip-btn ${paceHz === 0.7 ? 'active' : ''}`}
                onClick={() => setPaceHz(0.7)}
              >
                Yavaş · 0.7 Hz
              </button>
              <button
                type="button"
                className={`chip-btn ${paceHz === 1.0 ? 'active' : ''}`}
                onClick={() => setPaceHz(1.0)}
              >
                Orta · 1.0 Hz
              </button>
            </div>
          </div>
          <div className="progress-bar" style={{ borderRadius: 4, overflow: 'hidden' }}>
            <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="bilateral-truth-box">
          <span className="section-label">Aynı anda bugünün güvenli gerçeği</span>
          <p className="bilateral-truth">
            {adultTruth.trim() ||
              'O an geçmişte kaldı. Bugün yetişkinim, buradayım ve güvendeyim.'}
          </p>
        </div>

        <p className="step-hint" style={{ margin: 0, textAlign: 'center' }}>
          Kulaklık takılıysa ses sol ve sağ kulak arasında yumuşakça geçiş yapar; çeneni ve
          omuzlarını serbest bırak.
        </p>

        <div className="modal-footer">
          {!finished ? (
            <>
              <button
                type="button"
                className="btn-subtle btn-sm"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? <Pause size={14} /> : <Play size={14} />}
                <span>{running ? 'Duraklat' : 'Devam Et'}</span>
              </button>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  void ambientSound.playBowlChime(293.66);
                  onComplete();
                }}
              >
                <Check size={14} />
                <span>Yeterli, Tamamla</span>
              </button>
            </>
          ) : (
            <button type="button" className="btn-primary" onClick={onComplete}>
              <Check size={16} />
              <span>Hafiflemeyi Kaydet ve Devam Et</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
