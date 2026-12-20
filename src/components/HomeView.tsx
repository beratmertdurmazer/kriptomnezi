import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Clock,
  Compass,
  Feather,
  Heart,
  HelpCircle,
  Home,
  Lock,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { AppTab, ExcavationSeed, MemoryEntry } from '../types';
import { AGE_PERIOD_LABELS, SENSORY_CUES } from '../data/cues';

interface Props {
  memories: MemoryEntry[];
  roomCount: number;
  onStartExcavation: (seed?: ExcavationSeed) => void;
  onOpenJungTest: () => void;
  onOpenGrounding: () => void;
  onNavigate: (tab: AppTab) => void;
  onInspectMemory: (memory: MemoryEntry) => void;
}

export const HomeView: React.FC<Props> = ({
  memories,
  roomCount,
  onStartExcavation,
  onOpenJungTest,
  onOpenGrounding,
  onNavigate,
  onInspectMemory,
}) => {
  const [showGuide, setShowGuide] = useState<boolean>(() => memories.length === 0);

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
      {/* SERENE VISUAL HERO */}
      <section className="sanctuary-hero visual-hero">
        <div className="hero-top-row">
          <div className="hero-breath-badge" aria-hidden="true">
            <span className="hero-pulse-ring" />
            <span className="hero-pulse-core" />
          </div>
          <div className="hero-micro-pills">
            <span className="soft-pill sage">Sıfır AI</span>
            <span className="soft-pill">%100 Cihaz İçi</span>
            <span className="soft-pill amber">Günde 5–10 dk</span>
          </div>
        </div>

        <h1 className="page-title">Unutulmuş anılara güvenle yaklaş.</h1>

        <div className="hero-actions">
          <button
            type="button"
            className="btn-primary btn-lg full-mobile"
            onClick={() => onStartExcavation()}
          >
            <Feather size={17} />
            <span>Anı Kazısına Başla</span>
          </button>

          <button
            type="button"
            className="btn-secondary btn-lg"
            onClick={onOpenJungTest}
          >
            <Brain size={16} />
            <span>45 sn Jung Testi</span>
          </button>

          <button
            type="button"
            className="btn-subtle btn-lg"
            onClick={onOpenGrounding}
          >
            <Wind size={16} />
            <span>Nefes</span>
          </button>

          {!showGuide && (
            <button
              type="button"
              className="btn-subtle btn-lg"
              onClick={() => setShowGuide(true)}
            >
              <HelpCircle size={16} />
              <span>Rehber</span>
            </button>
          )}
        </div>
      </section>

      {/* ULTRA-SCANNABLE VISUAL QUICK GUIDE */}
      {showGuide && (
        <section className="onboarding-roadmap compact-guide fade-in" aria-label="Başlangıç Rotası">
          <div className="section-header-row">
            <span className="soft-pill sage">10 Saniyede Özeti</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowGuide(false)}
              aria-label="Rehberi Gizle"
              title="Rehberi Gizle"
            >
              <X size={15} />
            </button>
          </div>

          <div className="clarity-pillars">
            <div className="clarity-pillar">
              <div className="clarity-pillar-head">
                <Heart size={15} />
                <strong>Neye Fayda Sağlar?</strong>
              </div>
              <p>Gömülü anıları güvenle açar, duygusal ağırlığı hafifletir.</p>
            </div>
            <div className="clarity-pillar">
              <div className="clarity-pillar-head">
                <Sparkles size={15} />
                <strong>Sana Ne Sağlar?</strong>
              </div>
              <p>Çocukluk evi tuvali, beden haritası, sesli kayıt ve 35 sn şifa.</p>
            </div>
            <div className="clarity-pillar">
              <div className="clarity-pillar-head">
                <Clock size={15} />
                <strong>Ne Kadar Kullanmalısın?</strong>
              </div>
              <p>Günde 1 oturum (5–10 dk), haftada 3–4 gün · 24 saat ara.</p>
            </div>
          </div>

          <div className="visual-step-strip">
            <button
              type="button"
              className="visual-step-pill"
              onClick={() => onNavigate('map')}
            >
              <span className="roadmap-num">1</span>
              <div>
                <strong>Kıvılcım seç</strong>
                <span>Ev haritası veya kanca</span>
              </div>
              <ArrowRight size={14} className="step-pill-arrow" />
            </button>

            <button
              type="button"
              className="visual-step-pill"
              onClick={() => onStartExcavation()}
            >
              <span className="roadmap-num">2</span>
              <div>
                <strong>Sesle veya yazarak anlat</strong>
                <span>5 kısa görsel adım</span>
              </div>
              <ArrowRight size={14} className="step-pill-arrow" />
            </button>

            <button
              type="button"
              className="visual-step-pill"
              onClick={() => onNavigate('archive')}
            >
              <span className="roadmap-num">3</span>
              <div>
                <strong>35 sn şifa &amp; arşiv</strong>
                <span>Kişisel özetini gör</span>
              </div>
              <ArrowRight size={14} className="step-pill-arrow" />
            </button>
          </div>
        </section>
      )}

      {/* THREE VISUAL ENTRY DOORS */}
      <section className="doors-grid">
        <button
          type="button"
          className="door-card"
          onClick={() => onNavigate('map')}
        >
          <div className="door-icon sage">
            <Home size={20} />
          </div>
          <h3>Çocukluk Evi</h3>
          <p>Katlar, odalar ve fotoğraf üzerine anı iğnele.</p>
          <span className="door-link">
            {roomCount} alan <ArrowRight size={14} />
          </span>
        </button>

        <button
          type="button"
          className="door-card"
          onClick={() => onNavigate('cues')}
        >
          <div className="door-icon amber">
            <Sparkles size={20} />
          </div>
          <h3>Duyusal Kancalar</h3>
          <p>30 koku, ses ve 60 sn hızlı çağrışım zinciri.</p>
          <span className="door-link">
            Keşfet <ArrowRight size={14} />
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
            <Compass size={20} />
          </div>
          <h3>2–4 Yaş Modu</h3>
          <p>Hikaye değil; ışık, koku ve beden hissi yakala.</p>
          <span className="door-link">
            Başlat <ArrowRight size={14} />
          </span>
        </button>
      </section>

      {/* COMPACT DAILY SENSORY SPARK */}
      <section className="daily-spark-card compact-spark">
        <div className="spark-content">
          <span className="soft-pill amber">Günün Kıvılcımı</span>
          <h2 className="spark-title">{dailyCue.label}</h2>
          <p className="spark-prompt">{dailyCue.prompt}</p>
        </div>
        <button
          type="button"
          className="btn-secondary btn-sm spark-cta"
          onClick={() =>
            onStartExcavation({
              triggerCue: dailyCue.label,
              suggestedSound: dailyCue.suggestedSound,
            })
          }
        >
          <Feather size={14} />
          <span>Kazıya Geç</span>
        </button>
      </section>

      {/* RECENT MEMORIES */}
      {memories.length > 0 && (
        <section className="surface-card">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">Son kayıtların</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {memories.length} anı
                {totalRelief > 0 && ` · −${totalRelief} puan duygusal yük`}
              </span>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => onNavigate('archive')}
            >
              Arşiv <ArrowRight size={14} />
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

      {/* MINIMAL 1-LINE TRUST FOOTER */}
      <footer className="honest-footer minimal-footer">
        <Lock size={14} />
        <span>Sahte anı telkin edilmez · Üyelik yok · Tüm veriler yalnızca kendi cihazında kalır.</span>
      </footer>
    </div>
  );
};
