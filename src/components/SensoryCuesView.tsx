import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Feather,
  Mic,
  MicOff,
  Plus,
  Shuffle,
  Sparkles,
  Volume2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  ExcavationSeed,
  SenseCategory,
  SensoryCue,
  SoundscapeId,
} from '../types';
import { SENSE_CATEGORY_LABELS, SENSORY_CUES } from '../data/cues';
import { ambientSound, SOUNDSCAPE_LABELS } from '../engine/ambientSound';
import {
  isSpeechDictationSupported,
  TurkishDictationController,
} from '../engine/speechDictation';

interface Props {
  activeSound: SoundscapeId;
  onChangeSound: (id: SoundscapeId) => void;
  onStartFromCue: (seed: ExcavationSeed) => void;
}

const CATEGORIES: Array<SenseCategory | 'all'> = [
  'all',
  'home_light',
  'smell_taste',
  'sound_era',
  'touch_body',
  'childhood',
];

const SOUNDS: SoundscapeId[] = ['none', 'rain', 'hearth', 'summer', 'breeze'];

export const SensoryCuesView: React.FC<Props> = ({
  activeSound,
  onChangeSound,
  onStartFromCue,
}) => {
  const [category, setCategory] = useState<SenseCategory | 'all'>('all');
  const [spotlightIdx, setSpotlightIdx] = useState<number>(0);
  const [customCue, setCustomCue] = useState('');

  // Rapid 60s Free-Association Chain state
  const [chain, setChain] = useState<string[]>([]);
  const [chainInput, setChainInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const dictationRef = useRef<TurkishDictationController | null>(null);
  const speechSupported = isSpeechDictationSupported();

  const filtered =
    category === 'all'
      ? SENSORY_CUES
      : SENSORY_CUES.filter((c) => c.category === category);

  const spotlight: SensoryCue =
    filtered[spotlightIdx % Math.max(1, filtered.length)] ?? SENSORY_CUES[0];

  const handleNextCue = () => {
    if (filtered.length <= 1) return;
    let next = Math.floor(Math.random() * filtered.length);
    if (next === spotlightIdx % filtered.length) {
      next = (next + 1) % filtered.length;
    }
    setSpotlightIdx(next);
  };

  const handleSelectCue = (cue: SensoryCue, idx: number) => {
    setSpotlightIdx(idx);
    if (cue.suggestedSound && cue.suggestedSound !== 'none') {
      void ambientSound.play(cue.suggestedSound);
      onChangeSound(cue.suggestedSound);
    }
  };

  const addChainItem = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setChain((prev) => [...prev, clean]);
    setChainInput('');
  };

  const toggleChainDictation = () => {
    if (isListening) {
      dictationRef.current?.stop();
      setIsListening(false);
      return;
    }
    const ctrl = new TurkishDictationController();
    dictationRef.current = ctrl;
    ctrl.start({
      onFinalText: (chunk) => addChainItem(chunk),
      onStateChange: (l) => setIsListening(l),
    });
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCue.trim()) return;
    onStartFromCue({
      triggerCue: customCue.trim(),
      suggestedSound: activeSound,
    });
    setCustomCue('');
  };

  return (
    <div className="view-stack fade-in">
      <header className="view-header">
        <div>
          <h1 className="page-title">Duyusal kancalar &amp; hızlı çağrışım</h1>
          <p className="page-subtitle">
            Crovitz çağrışım tekniği ve Proust koku/ses tetikleyicileri. Aklına düşen ilk kelimeleri
            düşünmeden zincirle — unutulmuş sahne birkaç saniyede kendiliğinden belirecek.
          </p>
        </div>
      </header>

      {/* AMBIENT SOUNDSCAPE BAR */}
      <section className="soundscape-bar">
        <span className="section-label">Ortam sesi</span>
        <div className="chip-wrap">
          {SOUNDS.map((id) => (
            <button
              key={id}
              type="button"
              className={`chip-btn ${activeSound === id ? 'active' : ''}`}
              onClick={() => onChangeSound(id)}
            >
              {id !== 'none' && <Volume2 size={13} />}
              <span>{SOUNDSCAPE_LABELS[id]}</span>
            </button>
          ))}
        </div>
      </section>

      {/* SPOTLIGHT CUE CARD */}
      <section className="cue-spotlight">
        <div className="section-header-row">
          <span className="soft-pill amber">
            {SENSE_CATEGORY_LABELS[spotlight.category]}
          </span>
          <button type="button" className="btn-subtle btn-sm" onClick={handleNextCue}>
            <Shuffle size={14} />
            <span>Başka Kanca Çek</span>
          </button>
        </div>

        <h2 className="cue-spotlight-title">{spotlight.label}</h2>
        <p className="cue-spotlight-prompt">{spotlight.prompt}</p>

        {spotlight.smellTask && (
          <div className="smell-task-box">
            <Wind size={15} />
            <span>
              <strong>Gerçek Koku Görevi (Proust Etkisi):</strong> {spotlight.smellTask}
            </span>
          </div>
        )}

        <div className="header-actions" style={{ paddingTop: 4 }}>
          <button
            type="button"
            className="btn-primary btn-lg full-mobile"
            onClick={() =>
              onStartFromCue({
                triggerCue: spotlight.label,
                suggestedSound: spotlight.suggestedSound ?? activeSound,
                associationChain: chain.length > 0 ? chain : undefined,
              })
            }
          >
            <Feather size={16} />
            <span>Bir Kırıntı Geldi — Yakala ve Şifalandır</span>
          </button>
        </div>
      </section>

      {/* 60-SECOND RAPID FREE-ASSOCIATION CHAIN */}
      <section className="surface-card chain-card">
        <div className="section-header-row">
          <div>
            <span className="soft-pill sage">
              <Zap size={12} /> Anında Zincirleme Çağrışım
            </span>
            <h3 className="section-heading" style={{ marginTop: 6 }}>
              &ldquo;{spotlight.label}&rdquo; deyince ilk 3 saniyede aklına ne düşüyor?
            </h3>
          </div>
          {chain.length > 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => setChain([])}
            >
              Temizle
            </button>
          )}
        </div>

        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Mantıklı olmasına çalışma: tek bir renk, eşya, ses veya yüz yazıp <kbd>Enter</kbd>&apos;a
          bas. 3–5 halka birleşince gizli anı kendiliğinden netleşir.
        </p>

        <form
          className="chain-input-row"
          onSubmit={(e) => {
            e.preventDefault();
            addChainItem(chainInput);
          }}
        >
          <input
            type="text"
            className="text-input"
            placeholder="Örn: sarı lamba, soğuk zemin, çaydanlık, annemin sesi..."
            value={chainInput}
            onChange={(e) => setChainInput(e.target.value)}
          />
          {speechSupported && (
            <button
              type="button"
              className={`icon-btn ${isListening ? 'mic-active-icon' : ''}`}
              onClick={toggleChainDictation}
              aria-label={isListening ? 'Dinlemeyi Durdur' : 'Sesle Ekle'}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}
          <button
            type="submit"
            className="btn-secondary btn-sm"
            disabled={!chainInput.trim()}
          >
            <Plus size={15} />
            <span>Ekle</span>
          </button>
        </form>

        {chain.length > 0 && (
          <div className="chain-flow">
            <span className="chain-node seed">{spotlight.label}</span>
            {chain.map((item, idx) => (
              <React.Fragment key={`${item}-${idx}`}>
                <span className="chain-arrow">→</span>
                <span className="chain-node">
                  {item}
                  <button
                    type="button"
                    className="chain-remove"
                    aria-label="Kaldır"
                    onClick={() => setChain((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <X size={11} />
                  </button>
                </span>
              </React.Fragment>
            ))}
          </div>
        )}

        {chain.length >= 2 && (
          <div style={{ paddingTop: 4 }}>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => {
                dictationRef.current?.stop();
                onStartFromCue({
                  triggerCue: spotlight.label,
                  suggestedSound: spotlight.suggestedSound ?? activeSound,
                  associationChain: chain,
                });
              }}
            >
              <span>Bu Zincirden Anı Kazısı Başlat ({chain.length} halka)</span>
              <ArrowRight size={15} />
            </button>
          </div>
        )}
      </section>

      {/* CUSTOM TRIGGER INPUT */}
      <form className="custom-cue-bar" onSubmit={handleCustomSubmit}>
        <input
          type="text"
          className="text-input"
          placeholder="Kendi aklına gelen bir koku, şarkı, eşya veya kelimeyle doğrudan başla..."
          value={customCue}
          onChange={(e) => setCustomCue(e.target.value)}
        />
        <button
          type="submit"
          className="btn-secondary"
          disabled={!customCue.trim()}
        >
          <span>Başlat</span>
          <ArrowRight size={15} />
        </button>
      </form>

      {/* CATEGORY FILTER & FULL CUE GALLERY */}
      <div className="filter-pills">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`filter-pill ${category === cat ? 'active' : ''}`}
            onClick={() => {
              setCategory(cat);
              setSpotlightIdx(0);
            }}
          >
            {cat === 'all' ? 'Tüm Duyular' : SENSE_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="cues-grid">
        {filtered.map((cue, idx) => {
          const isCurrent = cue.id === spotlight.id;
          return (
            <button
              key={cue.id}
              type="button"
              className={`cue-mini-card ${isCurrent ? 'active' : ''}`}
              onClick={() => handleSelectCue(cue, idx)}
            >
              <div className="section-header-row">
                <span className="cue-mini-cat">{SENSE_CATEGORY_LABELS[cue.category]}</span>
                {cue.smellTask && <Sparkles size={13} style={{ color: 'var(--amber)' }} />}
              </div>
              <strong>{cue.label}</strong>
              <p>{cue.prompt}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
