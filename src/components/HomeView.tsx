import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Compass,
  Feather,
  HelpCircle,
  Home,
  Lock,
  ShieldCheck,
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
      {/* CALM, HUMAN DAYLIGHT INTRO */}
      <section className="sanctuary-hero">
        <h1 className="page-title">
          Derinlerde kalan anılara şefkatle ve güvenle yaklaş.
        </h1>
        <p className="page-subtitle">
          Zorlamadan, sahte anı üretmeden: Bilişsel görüşme, sınırsız çocukluk evi tuvali,
          koku/ses kancaları ve 35 sn çift yönlü şifa adımlarıyla unutulmuş parçaları hatırlayıp
          yükünü hafiflet.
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
            onClick={onOpenJungTest}
          >
            <Brain size={16} />
            <span>45 sn Jung Duraksama Testi</span>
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
              <span>Nasıl Kullanılır?</span>
            </button>
          )}
        </div>
      </section>

      {/* FIRST-TIME USER 3-STEP GUIDED ROADMAP */}
      {showGuide && (
        <section className="onboarding-roadmap fade-in" aria-label="Başlangıç Rotası">
          <div className="section-header-row">
            <div>
              <span className="soft-pill sage">İlk kez geliyorsan · 4 dakikalık rota</span>
              <h2 className="section-heading" style={{ marginTop: 6 }}>
                Nereden ve hangi sırayla başlamalısın?
              </h2>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowGuide(false)}
              aria-label="Rehberi Gizle"
              title="Rehberi Gizle"
            >
              <X size={16} />
            </button>
          </div>

          <div className="roadmap-steps">
            <div className="roadmap-step">
              <div className="roadmap-step-head">
                <span className="roadmap-num">1</span>
                <strong>Bir kıvılcım seç</strong>
                <span className="roadmap-time">~1 dk</span>
              </div>
              <p>
                Aklında hazır bir anı yoksa sorun değil. Önce <strong>Çocukluk Evinde</strong> bir
                odaya gir ya da <strong>Kancalar</strong>&apos;dan bir koku/ses çekip 3 kelime
                zincirle.
              </p>
              <div className="roadmap-actions">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onNavigate('map')}
                >
                  <Home size={13} /> Çocukluk Evi
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onNavigate('cues')}
                >
                  <Sparkles size={13} /> Kanca Çek
                </button>
              </div>
            </div>

            <div className="roadmap-step">
              <div className="roadmap-step-head">
                <span className="roadmap-num">2</span>
                <strong>5 adımlı kazıyı aç</strong>
                <span className="roadmap-time">~2 dk</span>
              </div>
              <p>
                Küçücük bir ışık, koku veya beden hissi belirdiğinde kazıyı başlat. İstersen gözlerin
                kapalı <strong>Sesli Rehber</strong>&apos;i dinleyip <strong>Sesle Anlat</strong>.
              </p>
              <div className="roadmap-actions">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => onStartExcavation()}
                >
                  <Feather size={13} /> Şimdi Başlat
                </button>
              </div>
            </div>

            <div className="roadmap-step">
              <div className="roadmap-step-head">
                <span className="roadmap-num">3</span>
                <strong>Şifa &amp; arşivine kaydet</strong>
                <span className="roadmap-time">~1 dk</span>
              </div>
              <p>
                Eski izi bugünün güvenli gerçeğiyle buluştur, <strong>35 sn çift yönlü</strong>{' '}
                işlemeyle yükünü hafiflet ve kendi <strong>Anılarım</strong> zaman çizelgene kaydet.
              </p>
              <div className="roadmap-actions">
                <button
                  type="button"
                  className="btn-subtle btn-sm"
                  onClick={() => onNavigate('archive')}
                >
                  Anılarımı Gör <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>

          <div className="roadmap-trust">
            <Lock size={14} />
            <span>
              <strong>Üyelik yok · Sunucu yok:</strong> Yazdıkların ve eklediğin fotoğraflar
              yalnızca kendi cihazında saklanır, kimseyle paylaşılmaz.
            </span>
          </div>
        </section>
      )}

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
            Sınırsız kat ve oda ekle, serbest duvar çiz veya fotoğraf yükle; 85 cm çocuk boyundan
            mekansal anı zincirlerini aç.
          </p>
          <span className="door-link">
            {roomCount} alan hazır <ArrowRight size={14} />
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
          <h3>Duyusal Kanca &amp; Zincir</h3>
          <p>
            Mandalina kokusu, yağmur sesi, koridor ışığı gibi 30 somut kancayla 60 saniyede hızlı
            çağrışım zinciri kur.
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
