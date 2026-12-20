import React, { useEffect, useState } from 'react';
import { HeartHandshake, ShieldCheck, Wind, X } from 'lucide-react';
import { ambientSound } from '../engine/ambientSound';

interface Props {
  onClose: () => void;
}

type SighPhase = 'inhale1' | 'inhale2' | 'exhale';

const PHASE_COPY: Record<SighPhase, { title: string; sub: string; durationMs: number }> = {
  inhale1: {
    title: 'Burundan derin nefes al',
    sub: 'Ciğerlerinin alt kısmına kadar sakince doldur',
    durationMs: 3000,
  },
  inhale2: {
    title: 'Üstüne kısa bir ek nefes daha',
    sub: 'Fizyolojik iç çekiş — alveolleri açar, kalp hızını düşürür',
    durationMs: 1400,
  },
  exhale: {
    title: 'Ağızdan çok yavaşça bırak',
    sub: 'Omuzlarını düşür, çeneni gevşet...',
    durationMs: 5600,
  },
};

const GROUNDING_STEPS = [
  { count: '5', sense: 'Gördüğün', hint: 'Şu an bulunduğun odada gözünün seçtiği 5 sakin nesneyi içinden say.' },
  { count: '4', sense: 'Dokunduğun', hint: 'Ayak tabanının yere temasını, oturduğun yüzeyi veya elindeki sıcaklığı hisset.' },
  { count: '3', sense: 'Duyduğun', hint: 'Odanın içindeki veya dışarıdan gelen 3 gerçek sesi fark et.' },
  { count: '2', sense: 'Kokladığın', hint: 'Havadaki iki hafif kokuyu veya taze nefesin serinliğini algıla.' },
  { count: '1', sense: 'Şimdiki Gerçek', hint: 'İçinden söyle: "Bugün buradayım, yetişkinim ve şu an güvendeyim."' },
];

export const GroundingModal: React.FC<Props> = ({ onClose }) => {
  const [mode, setMode] = useState<'breath' | 'senses'>('breath');
  const [phase, setPhase] = useState<SighPhase>('inhale1');
  const [cycles, setCycles] = useState(0);
  const [checkedSenses, setCheckedSenses] = useState<number[]>([]);

  useEffect(() => {
    if (mode !== 'breath') return;
    let cancelled = false;
    let timer = 0;

    const runStep = (current: SighPhase) => {
      if (cancelled) return;
      setPhase(current);
      if (current === 'exhale') {
        void ambientSound.playBowlChime(261.63);
      }
      timer = window.setTimeout(() => {
        if (current === 'inhale1') runStep('inhale2');
        else if (current === 'inhale2') runStep('exhale');
        else {
          setCycles((c) => c + 1);
          runStep('inhale1');
        }
      }, PHASE_COPY[current].durationMs);
    };

    runStep('inhale1');
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode]);

  const toggleSense = (idx: number) => {
    setCheckedSenses((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const info = PHASE_COPY[phase];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Nefes ve Topraklanma Alanı"
      onClick={onClose}
    >
      <div className="modal-sheet grounding-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <div>
            <span className="soft-pill sage">
              <ShieldCheck size={13} /> Güvenli Liman · Şimdi ve Burada
            </span>
            <h2>Nefes Al &amp; Topraklan</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </header>

        <div className="segmented" style={{ marginBottom: 4 }}>
          <button
            type="button"
            className={`seg-opt ${mode === 'breath' ? 'active' : ''}`}
            onClick={() => setMode('breath')}
          >
            <strong>Fizyolojik İç Çekiş</strong>
            <span>Sinir sistemini 30 sn&apos;de sakinleştirir</span>
          </button>
          <button
            type="button"
            className={`seg-opt ${mode === 'senses' ? 'active' : ''}`}
            onClick={() => setMode('senses')}
          >
            <strong>5-4-3-2-1 Topraklanma</strong>
            <span>Şimdiki ana güvenle dönüş</span>
          </button>
        </div>

        {mode === 'breath' ? (
          <div className="breath-stage">
            <div className={`sigh-orb ${phase}`}>
              <Wind size={26} />
            </div>
            <h3 className="breath-title">{info.title}</h3>
            <p className="breath-sub">{info.sub}</p>
            <span className="soft-pill mono-num">Tamamlanan nefes: {cycles}</span>
          </div>
        ) : (
          <div className="grounding-list">
            {GROUNDING_STEPS.map((item, idx) => {
              const done = checkedSenses.includes(idx);
              return (
                <button
                  key={item.count}
                  type="button"
                  className={`grounding-row ${done ? 'done' : ''}`}
                  onClick={() => toggleSense(idx)}
                >
                  <span className="grounding-num">{item.count}</span>
                  <div>
                    <strong>{item.sense}</strong>
                    <p>{item.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="clinical-note">
          <HeartHandshake size={16} />
          <span>
            Bu uygulama öz-farkındalık ve duygusal bütünleşme rehberidir; tıbbi veya psikoterapi
            tedavisinin yerine geçmez. Çok yoğun veya sarsıcı bir travma yüzeye çıkarsa bir ruh
            sağlığı uzmanıyla paylaşmaktan çekinme.
          </span>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            Kendimi Daha Sakin Hissediyorum
          </button>
        </div>
      </div>
    </div>
  );
};
