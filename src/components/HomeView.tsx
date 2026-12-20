import React, { useMemo } from 'react';
import {
  ArrowRight,
  Compass,
  Feather,
  Home,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react';
import { AppTab, ExcavationSeed, MemoryEntry } from '../types';
import { AGE_PERIOD_LABELS, SENSORY_CUES } from '../data/cues';

interface Props {
  memories: MemoryEntry[];
  roomCount: number;
  onStartExcavation: (seed?: ExcavationSeed) => void;
  onOpenGrounding: () => void;
  onNavigate: (tab: AppTab) => void;
  onInspectMemory: (memory: MemoryEntry) => void;
}

export const HomeView: React.FC<Props> = ({
  memories,
  roomCount,
  onStartExcavation,
  onOpenGrounding,
  onNavigate,
  onInspectMemory,
}) => {
  // Deterministic calm daily sensory spark
  const dailyCue = useMemo(() => {
    const dayIndex = Math.floor(Date.now() / 86_400_000) % SENSORY_CUES.length;
    return SENSORY_CUES[dayIndex];
  }, []);

  const totalRelief = memories.reduce(
    (sum, m) => sum + Math.max(0, m.intensityBefore - m.intensityAfter),
    0
  );

  return (
    <div className="view-stack fade-in">
      {/* CALM, HUMAN DAYLIGHT INTRO */}
      <section className="sanctuary-hero">
        <h1 className="page-title">
          Derinlerde kalan anılara şefkatle ve güvenle yaklaş.
        </h1>
        <p className="page-subtitle">
          Zorlamadan, sahte anı üretmeden: Bilişsel görüşme, çocukluk evi krokisi, koku/ses
          kancaları ve bellek yeniden işleme adımlarıyla unutulmuş parçaları hatırlayıp yükünü
          hafiflet.
        </p>

        <div className="hero-actions">
          <button
            type="button"
            className="btn-primary btn-lg full-mobile"
            onClick={() => onStartExcavation()}
          >
            <Feather size={17} />
            <span>Güvenli Anı Kazısına Başla</span>
          </button>

          <button
            type="button"
            className="btn-secondary btn-lg"
            onClick={onOpenGrounding}
          >
            <Wind size={16} />
            <span>Önce Nefes Al</span>
          </button>
        </div>
      </section>

      {/* THREE CLEAR MEMORY ENTRY DOORS */}
      <section className="doors-grid">
        <button
          type="button"
          className="door-card"
          onClick={() => onNavigate('map')}
        >
          <div className="door-icon sage">
            <Home size={19} />
          </div>
          <h3>Çocukluk Evinde Yürü</h3>
          <p>
            İlk evinin odalarını haritala ve 85 cm çocuk boyundan bakarak mekansal anı zincirlerini
            aç.
          </p>
          <span className="door-link">
            {roomCount} oda hazır <ArrowRight size={14} />
          </span>
        </button>

        <button
          type="button"
          className="door-card"
          onClick={() => onNavigate('cues')}
        >
          <div className="door-icon amber">
            <Sparkles size={19} />
          </div>
          <h3>Duyusal Kanca Çek</h3>
          <p>
            Mandalina kokusu, yağmur sesi, koridor ışığı gibi 30 somut Crovitz ve Proust kancasıyla
            kıvılcım yakala.
          </p>
          <span className="door-link">
            Kancalara geç <ArrowRight size={14} />
          </span>
        </button>

        <button
          type="button"
          className="door-card"
          onClick={() =>
            onStartExcavation({
              initialAgePeriod: 'age_2_4',
              suggestedSound: 'rain',
            })
          }
        >
          <div className="door-icon sky">
            <Compass size={19} />
          </div>
          <h3>2–4 Yaş Kırıntı Modu</h3>
          <p>
            Erken çocukluk hikaye değil; ışık, doku, koku ve beden hissi olarak gelir. Sadece ham
            duyuları yakala.
          </p>
          <span className="door-link">
            Erken kazı başlat <ArrowRight size={14} />
          </span>
        </button>
      </section>

      {/* DAILY GENTLE SENSORY SPARK */}
      <section className="daily-spark-card">
        <div className="section-header-row">
          <span className="soft-pill amber">Günün Duyusal Kıvılcımı</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => onNavigate('cues')}
          >
            Tüm kancalar <ArrowRight size={14} />
          </button>
        </div>
        <h2 className="spark-title">{dailyCue.label}</h2>
        <p className="spark-prompt">{dailyCue.prompt}</p>
        <div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() =>
              onStartExcavation({
                triggerCue: dailyCue.label,
                suggestedSound: dailyCue.suggestedSound,
              })
            }
          >
            <Feather size={14} />
            <span>Bu kancayla bir kırıntı yakala</span>
          </button>
        </div>
      </section>

      {/* RECENT MEMORIES & HEALING JOURNEY */}
      {memories.length > 0 && (
        <section className="surface-card">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">Son anı ve şifa kayıtların</h2>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {memories.length} anı kaydedildi
                {totalRelief > 0 && ` · Toplam ${totalRelief} puan duygusal hafifleme`}
              </span>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => onNavigate('archive')}
            >
              Tüm arşiv <ArrowRight size={14} />
            </button>
          </div>

          <div className="history-list">
            {memories.slice(0, 3).map((m) => (
              <button
                key={m.id}
                type="button"
                className="history-row"
                onClick={() => onInspectMemory(m)}
              >
                <div className="history-left">
                  <strong>{m.title}</strong>
                  <span>
                    {AGE_PERIOD_LABELS[m.agePeriod].short} · {m.initialEmotion}
                  </span>
                </div>
                <span className="soft-pill sage mono-num">
                  {m.intensityBefore} → {m.intensityAfter}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* HONEST SCIENTIFIC & PRIVACY FOOTER NOTE */}
      <footer className="honest-footer">
        <ShieldCheck size={16} />
        <p>
          <strong>Bilimsel dürüstlük ve gizlilik:</strong> 4 yaş öncesi izler film şeridi gibi
          değil, kısa duyusal kırıntılar halinde gelir; uygulama seni yönlendirmez ve sahte anı
          telkin etmez. Tüm yazdıkların yalnızca kendi tarayıcında kalır.
        </p>
      </footer>
    </div>
  );
};
