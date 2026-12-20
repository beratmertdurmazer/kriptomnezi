import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Feather,
  Headphones,
  Heart,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  AgePeriod,
  BodySensationEntry,
  DialogueTurn,
  EpistemicStatus,
  ExcavationSeed,
  LightingMood,
  MemoryEntry,
  MemoryRoom,
  PerspectiveMode,
  SoundscapeId,
} from '../types';
import {
  AGE_PERIOD_LABELS,
  DEEPENER_PROMPTS,
  EMOTION_CHIPS,
  EPISTEMIC_META,
  LIGHTING_LABELS,
  MISMATCH_PROMPTS,
  PERSPECTIVE_META,
  SENSORY_TAG_CHIPS,
} from '../data/cues';
import { ambientSound, SOUNDSCAPE_LABELS } from '../engine/ambientSound';
import {
  isSpeechDictationSupported,
  TurkishDictationController,
} from '../engine/speechDictation';
import { guidedVoice, isGuidedVoiceSupported } from '../engine/guidedVoice';
import { BodyMapSelector } from './BodyMapSelector';
import { BilateralProcessor } from './BilateralProcessor';

interface Props {
  seed?: ExcavationSeed;
  rooms: MemoryRoom[];
  onSaveMemory: (entry: MemoryEntry) => void;
  onOpenGrounding: () => void;
  onCancel: () => void;
}

const STEPS = [
  'Güvenli Zemin',
  'Duyusal & Bedensel Kapı',
  'Ham Kırıntı',
  'Aktif İmgelem & Şifa',
  'Doğruluk Mührü',
];

const STEP_VOICE_SCRIPTS = [
  'Önce bugünde güvende olduğunu hisset. Ayaklarını yere bas, burundan sakince derin bir nefes al ve omuzlarını serbest bırak.',
  'Şimdi zihnini o dönemin ışığına ve bedenindeki izlere yerleştir. Birden fazla beden bölgesi seçebilirsin. Olayı zorlama, sadece ortamı hisset.',
  'Zihnine düşen ham kırıntıyı yargılamadan anlat veya yaz. Sadece bir renk, bir koku ya da bedenindeki bir his bile çok değerlidir.',
  'Şimdi küçük halinle kısa bir iç diyalog kur, eski izi bugünün güvenli gerçeğiyle buluştur ve 35 saniyelik çift yönlü şifa işlemini başlat.',
  'Harika bir çalışma yaptın. Şimdi bu anına dürüst bir doğruluk etiketi ver ve güvenle kendi arşivine kaydet.',
];

const SOUNDS: SoundscapeId[] = ['none', 'rain', 'hearth', 'summer', 'breeze'];

export const ExcavationFlow: React.FC<Props> = ({
  seed,
  rooms,
  onSaveMemory,
  onOpenGrounding,
  onCancel,
}) => {
  const [step, setStep] = useState(0);
  const [soundId, setSoundId] = useState<SoundscapeId>(seed?.suggestedSound ?? 'none');
  const [voiceGuideOn, setVoiceGuideOn] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'in1' | 'in2' | 'out'>('in1');

  // Step 2: Sensory & Multi-Zone Somatic context
  const [agePeriod, setAgePeriod] = useState<AgePeriod>(seed?.initialAgePeriod ?? 'age_4_7');
  const [exactAgeHint, setExactAgeHint] = useState('');
  const [perspective, setPerspective] = useState<PerspectiveMode>('child_85cm');
  const [lighting, setLighting] = useState<LightingMood>('afternoon_warm');
  const [sensoryTags, setSensoryTags] = useState<string[]>([]);
  const [customSensoryInput, setCustomSensoryInput] = useState('');
  const [bodySensations, setBodySensations] = useState<BodySensationEntry[]>([]);

  // Step 3: Raw fragment + voice dictation + Cognitive Interview deepener
  const [rawFragment, setRawFragment] = useState(() =>
    seed?.associationChain && seed.associationChain.length > 0
      ? `${seed.triggerCue ? `${seed.triggerCue}: ` : ''}${seed.associationChain.join(', ')}... `
      : ''
  );
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [deepenerIdx, setDeepenerIdx] = useState(0);
  const [deepenedDetail, setDeepenedDetail] = useState('');

  // Step 4: Multi-emotions + Active Imagination Dialogue + Reconsolidation + Bilateral
  const [emotions, setEmotions] = useState<string[]>(['Özlem']);
  const [customEmotionInput, setCustomEmotionInput] = useState('');
  const [oldBelief, setOldBelief] = useState('');
  const [intensityBefore, setIntensityBefore] = useState(6);
  const [adultTruthMismatch, setAdultTruthMismatch] = useState('');

  const [dialogue, setDialogue] = useState<DialogueTurn[]>([]);
  const [dialogueSpeaker, setDialogueSpeaker] = useState<'adult' | 'inner_child'>('adult');
  const [dialogueInput, setDialogueInput] = useState('');

  const [compassionLetter, setCompassionLetter] = useState('');
  const [showBilateral, setShowBilateral] = useState(false);
  const [bilateralCompleted, setBilateralCompleted] = useState(false);
  const [releasedLoad, setReleasedLoad] = useState(false);
  const [intensityAfter, setIntensityAfter] = useState(3);

  // Step 5: Epistemic honesty & room pin
  const [title, setTitle] = useState('');
  const [epistemicStatus, setEpistemicStatus] = useState<EpistemicStatus>('sensory_fragment');
  const [verificationNote, setVerificationNote] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(seed?.roomId ?? '');

  const dictationRef = useRef<TurkishDictationController | null>(null);
  const speechSupported = isSpeechDictationSupported();
  const voiceSupported = isGuidedVoiceSupported();

  useEffect(() => {
    if (step !== 0) return;
    let alive = true;
    let timer = 0;

    const cycle = (p: 'in1' | 'in2' | 'out') => {
      if (!alive) return;
      setBreathPhase(p);
      const ms = p === 'in1' ? 3000 : p === 'in2' ? 1400 : 5400;
      timer = window.setTimeout(() => {
        if (p === 'in1') cycle('in2');
        else if (p === 'in2') cycle('out');
        else cycle('in1');
      }, ms);
    };
    cycle('in1');
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [step]);

  useEffect(() => {
    if (voiceGuideOn) {
      guidedVoice.speak(STEP_VOICE_SCRIPTS[step] ?? '');
    }
    return () => {
      guidedVoice.stop();
    };
  }, [step, voiceGuideOn]);

  useEffect(() => {
    return () => {
      dictationRef.current?.stop();
      guidedVoice.stop();
      ambientSound.stop();
    };
  }, []);

  const handleToggleVoiceGuide = () => {
    const next = !voiceGuideOn;
    setVoiceGuideOn(next);
    guidedVoice.setEnabled(next);
    if (next) guidedVoice.speak(STEP_VOICE_SCRIPTS[step] ?? '');
  };

  const handleSelectSound = async (next: SoundscapeId) => {
    setSoundId(next);
    await ambientSound.play(next);
  };

  const toggleSensoryTag = (tag: string) => {
    setSensoryTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomSensory = () => {
    const clean = customSensoryInput.trim();
    if (!clean) return;
    if (!sensoryTags.includes(clean)) setSensoryTags((p) => [...p, clean]);
    setCustomSensoryInput('');
  };

  const toggleEmotion = (em: string) => {
    setEmotions((prev) => {
      if (prev.includes(em)) {
        return prev.length > 1 ? prev.filter((e) => e !== em) : prev;
      }
      return [...prev, em];
    });
  };

  const addCustomEmotion = () => {
    const clean = customEmotionInput.trim();
    if (!clean) return;
    if (!emotions.includes(clean)) setEmotions((p) => [...p, clean]);
    setCustomEmotionInput('');
  };

  const addDialogueTurn = () => {
    const clean = dialogueInput.trim();
    if (!clean) return;
    setDialogue((prev) => [...prev, { speaker: dialogueSpeaker, text: clean }]);
    setDialogueInput('');
    // Automatically alternate speaker so Jungian inner dialogue flows effortlessly!
    setDialogueSpeaker((s) => (s === 'adult' ? 'inner_child' : 'adult'));
  };

  const toggleDictation = () => {
    setSpeechError(null);
    if (isListening) {
      dictationRef.current?.stop();
      setIsListening(false);
      setInterimText('');
      return;
    }

    guidedVoice.stop();
    const ctrl = new TurkishDictationController();
    dictationRef.current = ctrl;
    ctrl.start({
      onFinalText: (chunk) => {
        setRawFragment((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
      },
      onInterimText: (chunk) => setInterimText(chunk),
      onStateChange: (listening) => setIsListening(listening),
      onError: (msg) => setSpeechError(msg),
    });
  };

  const handleSymbolicRelease = () => {
    setReleasedLoad(true);
    setIntensityAfter((prev) => Math.min(prev, Math.max(1, intensityBefore - 3)));
    void ambientSound.playBowlChime(293.66);
  };

  const goNext = () => {
    if (isListening) {
      dictationRef.current?.stop();
      setIsListening(false);
    }
    if (step === 3 && !title.trim()) {
      const roomName = rooms.find((r) => r.id === selectedRoomId)?.name;
      const autoTitle =
        seed?.triggerCue ||
        (roomName ? `${roomName} Anısı` : rawFragment.trim().split(/\s+/).slice(0, 5).join(' ')) ||
        'İsimsiz Anı Kırıntısı';
      setTitle(autoTitle);
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleSave = () => {
    dictationRef.current?.stop();
    guidedVoice.stop();
    ambientSound.stop();
    const room = rooms.find((r) => r.id === selectedRoomId);
    const now = Date.now();
    const entry: MemoryEntry = {
      id: `mem-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || seed?.triggerCue || 'Derin Anı Kırıntısı',
      createdAt: now,
      updatedAt: now,
      agePeriod,
      exactAgeHint: exactAgeHint.trim() || undefined,
      roomId: room?.id,
      roomLabel: room
        ? `${room.placeName} · ${room.floorName || 'Zemin Kat'} · ${room.name}`
        : seed?.roomLabel,
      triggerCue: seed?.triggerCue,
      associationChain: seed?.associationChain,
      perspective,
      lighting,
      sensoryTags,
      bodySensations: bodySensations.length > 0 ? bodySensations : undefined,
      rawFragment: rawFragment.trim(),
      deepenedDetail: deepenedDetail.trim() || undefined,
      initialEmotion: emotions.join(', '),
      emotions,
      oldBelief: oldBelief.trim() || undefined,
      intensityBefore,
      adultTruthMismatch: adultTruthMismatch.trim() || undefined,
      activeDialogue: dialogue.length > 0 ? dialogue : undefined,
      compassionLetter: compassionLetter.trim() || undefined,
      bilateralCompleted,
      releasedLoad,
      intensityAfter,
      epistemicStatus,
      verificationNote: verificationNote.trim() || undefined,
      linkedMemoryIds: [],
      followUps: [],
    };
    onSaveMemory(entry);
  };

  return (
    <div className="session-overlay" role="dialog" aria-modal="true" aria-label="Güvenli Anı Kazısı">
      <header className="session-topbar">
        <div className="pill-group">
          <span className="soft-pill sage mono-num">
            {step + 1} / {STEPS.length} · {STEPS[step]}
          </span>
          {seed?.roomLabel && (
            <span className="soft-pill">
              <MapPin size={12} /> {seed.roomLabel}
            </span>
          )}
          {seed?.triggerCue && <span className="soft-pill amber">{seed.triggerCue}</span>}
        </div>

        <div className="header-actions">
          {voiceSupported && (
            <button
              type="button"
              className={`chip-btn ${voiceGuideOn ? 'active' : ''}`}
              onClick={handleToggleVoiceGuide}
            >
              {voiceGuideOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>Sesli Rehber</span>
            </button>
          )}
          <button type="button" className="btn-grounding btn-sm" onClick={onOpenGrounding}>
            <Wind size={14} />
            <span>Nefes &amp; Topraklan</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              dictationRef.current?.stop();
              guidedVoice.stop();
              ambientSound.stop();
              onCancel();
            }}
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="progress-bar">
        <div
          className="progress-bar-fill"
          style={{ width: `${Math.round(((step + 1) / STEPS.length) * 100)}%` }}
        />
      </div>

      <div className="excavation-shell">
        {/* STEP 0: STABILIZATION */}
        {step === 0 && (
          <div className="excavation-card fade-in">
            <div className="breath-stage compact">
              <div
                className={`sigh-orb ${
                  breathPhase === 'in1'
                    ? 'inhale1'
                    : breathPhase === 'in2'
                      ? 'inhale2'
                      : 'exhale'
                }`}
              >
                <Wind size={24} />
              </div>
              <h2 className="step-title">Önce bugünde güvende olduğunu hisset</h2>
              <p className="step-lead">
                {breathPhase === 'in1' && 'Burundan sakince nefes al...'}
                {breathPhase === 'in2' && 'Üstüne kısa bir nefes daha ekle...'}
                {breathPhase === 'out' && 'Ağızdan çok yavaş bırak. Omuzların gevşesin.'}
              </p>
              <p className="step-sub">
                Derin anılara zorlamadan, bugünkü yetişkin gözünle güvenli bir mesafeden bakacağız.
                İstersen kesintisiz ortam seslerinden birini veya üstteki{' '}
                <strong>Sesli Rehber</strong>&apos;i açabilirsin:
              </p>
            </div>

            <div className="sound-row">
              {SOUNDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`chip-btn ${soundId === id ? 'active' : ''}`}
                  onClick={() => void handleSelectSound(id)}
                >
                  {id !== 'none' && <Volume2 size={13} />}
                  <span>{SOUNDSCAPE_LABELS[id]}</span>
                </button>
              ))}
            </div>

            <div className="step-nav">
              <span className="step-hint">
                Ağır gelirse istediğin an <strong>Nefes &amp; Topraklan</strong> butonuna bas.
              </span>
              <button type="button" className="btn-primary btn-lg" onClick={goNext}>
                <span>Hazırım, Kapıyı Aç</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: SENSORY CONTEXT + FULL MULTI-ZONE BODY MAP */}
        {step === 1 && (
          <div className="excavation-card fade-in">
            <div>
              <span className="section-label">Bilişsel Görüşme · Duyusal ve Bedensel Kapı</span>
              <h2 className="step-title">O dönemin ışığını ve bedenindeki izleri seç</h2>
              <p className="step-sub">
                Olayı düşünmeye zorlama. Birden fazla beden bölgesi seçip her biri için ayrı hisler
                tanımlayabilirsin.
              </p>
            </div>

            <div className="field-section">
              <span className="section-label">Yaklaşık dönem</span>
              <div className="chip-wrap">
                {(Object.keys(AGE_PERIOD_LABELS) as AgePeriod[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`chip-btn ${agePeriod === key ? 'active' : ''}`}
                    onClick={() => setAgePeriod(key)}
                  >
                    {AGE_PERIOD_LABELS[key].short}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="text-input"
                style={{ marginTop: 8 }}
                placeholder="Varsa tahmini yaş veya yıl notu (ör. 3.5 yaş civarı, 2002 yazı)"
                value={exactAgeHint}
                onChange={(e) => setExactAgeHint(e.target.value)}
              />
            </div>

            <div className="field-section">
              <span className="section-label">Bakış açısı</span>
              <div className="perspective-grid">
                {(Object.keys(PERSPECTIVE_META) as PerspectiveMode[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`option-tile ${perspective === p ? 'active' : ''}`}
                    onClick={() => setPerspective(p)}
                  >
                    <strong>{PERSPECTIVE_META[p].label}</strong>
                    <span>{PERSPECTIVE_META[p].hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field-section">
              <span className="section-label">O anın ışığı ve havası</span>
              <div className="chip-wrap">
                {(Object.keys(LIGHTING_LABELS) as LightingMood[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`chip-btn ${lighting === l ? 'active' : ''}`}
                    onClick={() => setLighting(l)}
                  >
                    {LIGHTING_LABELS[l]}
                  </button>
                ))}
              </div>
            </div>

            {/* FULL MULTI-ZONE BODY MAP */}
            <BodyMapSelector entries={bodySensations} onChange={setBodySensations} />

            <div className="field-section">
              <span className="section-label">İlk beliren duyular</span>
              <div className="chip-wrap">
                {Array.from(new Set([...SENSORY_TAG_CHIPS, ...sensoryTags])).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`chip-btn ${sensoryTags.includes(tag) ? 'active' : ''}`}
                    onClick={() => toggleSensoryTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <div className="custom-sensation-row">
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 38, fontSize: '0.84rem' }}
                  placeholder="Listede olmayan bir duyu veya detay ekle (ör. naftalin kokusu)..."
                  value={customSensoryInput}
                  onChange={(e) => setCustomSensoryInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSensory();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={!customSensoryInput.trim()}
                  onClick={addCustomSensory}
                >
                  <Plus size={14} /> Ekle
                </button>
              </div>
            </div>

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(0)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button type="button" className="btn-primary" onClick={goNext}>
                <span>Kırıntıyı Yakala</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: RAW FRAGMENT CAPTURE */}
        {step === 2 && (
          <div className="excavation-card fade-in">
            <div className="section-header-row">
              <div>
                <span className="section-label">Sansürsüz kayıt · Gözlerin kapalı konuşabilirsin</span>
                <h2 className="step-title">Zihnine düşen ham kırıntıyı bırak</h2>
              </div>
              {speechSupported && (
                <button
                  type="button"
                  className={`mic-pill ${isListening ? 'listening' : ''}`}
                  onClick={toggleDictation}
                >
                  {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                  <span>{isListening ? 'Dinliyor... Durdur' : 'Sesle Anlat'}</span>
                </button>
              )}
            </div>

            {seed?.associationChain && seed.associationChain.length > 0 && (
              <div className="chain-flow">
                {seed.triggerCue && <span className="chain-node seed">{seed.triggerCue}</span>}
                {seed.associationChain.map((word, idx) => (
                  <React.Fragment key={`${word}-${idx}`}>
                    <span className="chain-arrow">→</span>
                    <span className="chain-node">{word}</span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <p className="step-sub">
              Düzenli bir hikaye olmasına hiç gerek yok. Sadece bir duvar rengi, yerdeki halı,
              uzaktan gelen bir ses, bir koku ya da bedenindeki bir his bile çok değerlidir.
            </p>

            {speechError && <div className="inline-notice amber">{speechError}</div>}

            <div className="notebook-box">
              <textarea
                className="notebook-textarea"
                rows={6}
                placeholder="Örn: Koridorun ucunda sarı lamba yanıyor... Yerde serin bir zemin var, elim kapının kenarında..."
                value={rawFragment}
                onChange={(e) => setRawFragment(e.target.value)}
              />
              {interimText && <div className="interim-line">Algılanıyor: {interimText}</div>}
            </div>

            <div className="deepener-box">
              <div className="section-header-row">
                <span className="soft-pill sage">
                  <Compass size={13} /> Derinleştirici Bakış (Yönlendirmesiz)
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setDeepenerIdx((i) => (i + 1) % DEEPENER_PROMPTS.length)}
                >
                  <RefreshCw size={13} /> Başka soru
                </button>
              </div>
              <p className="deepener-question">{DEEPENER_PROMPTS[deepenerIdx]}</p>
              <textarea
                className="text-input"
                rows={2}
                placeholder="Bu açıdan bakınca yeni bir detay belirdiyse buraya not et (opsiyonel)..."
                value={deepenedDetail}
                onChange={(e) => setDeepenedDetail(e.target.value)}
              />
            </div>

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(1)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={rawFragment.trim().length < 4}
                onClick={goNext}
              >
                <span>Aktif İmgelem &amp; Şifaya Geç</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: JUNGIAN ACTIVE IMAGINATION + RECONSOLIDATION + BILATERAL */}
        {step === 3 && (
          <div className="excavation-card fade-in">
            <div>
              <span className="section-label">Jung Aktif İmgelem · Bellek Konsolidasyonu · Bilateral</span>
              <h2 className="step-title">Küçük halini dinle ve bugünün güveniyle dönüştür</h2>
              <p className="step-sub">
                Birden fazla duyguyu aynı anda seçebilir, küçük halinle kısa bir iç diyalog
                kurabilir ve 35 saniyelik çift yönlü işlemeyle bedendeki yükü hafifletebilirsin.
              </p>
            </div>

            {/* 1. Multi-select emotions + custom */}
            <div className="field-section">
              <span className="section-label">1. O anki duygular (birden fazla seçebilirsin)</span>
              <div className="chip-wrap">
                {Array.from(new Set([...EMOTION_CHIPS, ...emotions])).map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`chip-btn ${emotions.includes(em) ? 'active' : ''}`}
                    onClick={() => toggleEmotion(em)}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="custom-sensation-row">
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 38, fontSize: '0.84rem' }}
                  placeholder="Kendi duygunu ekle (ör. terk edilmişlik, utanç, hayranlık)..."
                  value={customEmotionInput}
                  onChange={(e) => setCustomEmotionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomEmotion();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={!customEmotionInput.trim()}
                  onClick={addCustomEmotion}
                >
                  <Plus size={14} /> Ekle
                </button>
              </div>

              <input
                type="text"
                className="text-input"
                style={{ marginTop: 4 }}
                placeholder="O anki küçük halin kendine dair hangi sessiz sonuca vardı? (opsiyonel)"
                value={oldBelief}
                onChange={(e) => setOldBelief(e.target.value)}
              />
              <label className="slider-field" style={{ marginTop: 6 }}>
                <div className="label-between">
                  <span>Başlangıç duygusal ağırlığı</span>
                  <span className="soft-pill amber mono-num">{intensityBefore} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={intensityBefore}
                  onChange={(e) => setIntensityBefore(Number(e.target.value))}
                />
              </label>
            </div>

            {/* 2. JUNGIAN ACTIVE IMAGINATION INNER DIALOGUE */}
            <div className="dialogue-box">
              <div className="section-header-row">
                <span className="soft-pill sage">
                  <MessageCircle size={13} /> Jung Aktif İmgelem · İç Diyalog (Opsiyonel)
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                O sahnedeki küçük haline bir soru sor, sonra onun ağzından sansürsüzce cevapla.
                Konuşmacı her satırda otomatik değişir.
              </p>

              {dialogue.length > 0 && (
                <div className="dialogue-thread">
                  {dialogue.map((turn, i) => (
                    <div key={i} className={`dialogue-bubble ${turn.speaker}`}>
                      <span className="dialogue-speaker">
                        {turn.speaker === 'adult' ? 'Yetişkin Ben' : 'O Günkü Küçük Halim'}
                      </span>
                      <p>{turn.text}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="dialogue-composer">
                <div className="pill-group">
                  <button
                    type="button"
                    className={`chip-btn ${dialogueSpeaker === 'adult' ? 'active' : ''}`}
                    onClick={() => setDialogueSpeaker('adult')}
                  >
                    Yetişkin Ben
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${dialogueSpeaker === 'inner_child' ? 'active' : ''}`}
                    onClick={() => setDialogueSpeaker('inner_child')}
                  >
                    Küçük Halim
                  </button>
                </div>
                <div className="custom-sensation-row">
                  <input
                    type="text"
                    className="text-input"
                    style={{ minHeight: 40, fontSize: '0.86rem' }}
                    placeholder={
                      dialogueSpeaker === 'adult'
                        ? 'Örn: Şu an orada en çok neye ihtiyacın var?'
                        : 'Örn: Sadece birinin elimi tutmasını ve gitmemesini istiyorum...'
                    }
                    value={dialogueInput}
                    onChange={(e) => setDialogueInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDialogueTurn();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={!dialogueInput.trim()}
                    onClick={addDialogueTurn}
                  >
                    Ekle
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Mismatch experience / Adult truth */}
            <div className="field-section">
              <span className="section-label">
                3. Bugünün gerçeği (O gün bilmediğin ama bugün doğru olan ne?)
              </span>
              <div className="starter-chips">
                {MISMATCH_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="starter-card"
                    onClick={() => setAdultTruthMismatch(prompt)}
                  >
                    <Sparkles size={13} />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
              <textarea
                className="text-input"
                rows={2}
                placeholder="Kendi cümlenle yazabilir veya yukarıdakilerden birine dokunabilirsin..."
                value={adultTruthMismatch}
                onChange={(e) => setAdultTruthMismatch(e.target.value)}
              />
            </div>

            {/* 4. LIVE 35s BILATERAL STEREO PROCESSING */}
            <div className={`bilateral-launch-card ${bilateralCompleted ? 'done' : ''}`}>
              <div>
                <span className="soft-pill sage">
                  <Headphones size={12} /> Anında Etki · Bilateral Stereo İşleme
                </span>
                <strong>
                  {bilateralCompleted
                    ? '35 sn çift yönlü şifa işlemi tamamlandı ✓'
                    : '35 saniyelik Çift Yönlü (Bilateral) Şifa İşlemi'}
                </strong>
                <span>
                  Sol–sağ yumuşak göz takibi ve stereo tınıyla duygusal gerilimi anında hafiflet.
                </span>
              </div>
              <button
                type="button"
                className={bilateralCompleted ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                onClick={() => setShowBilateral(true)}
              >
                <Headphones size={14} />
                <span>{bilateralCompleted ? 'Tekrar Uygula' : '35 sn Başlat'}</span>
              </button>
            </div>

            {/* 5. Compassion letter + release */}
            <div className="field-section">
              <span className="section-label">
                4. Küçük haline bugünden kalıcı şefkat cümlesi
              </span>
              <div className="notebook-box warm">
                <textarea
                  className="notebook-textarea"
                  rows={3}
                  placeholder="Örn: Orada ne kadar korktuğunu şimdi görüyorum. Artık yalnız değilsin, ben buradayım."
                  value={compassionLetter}
                  onChange={(e) => setCompassionLetter(e.target.value)}
                />
              </div>

              <div className={`release-box ${releasedLoad ? 'released' : ''}`}>
                <div>
                  <strong>
                    {releasedLoad
                      ? 'Derin bir nefesle bu anının ağırlığı serbest bırakıldı'
                      : 'Hazır hissettiğinde derin bir nefes vererek yükü bırak'}
                  </strong>
                  <span>
                    {releasedLoad
                      ? 'Anı artık acı veren bir düğüm değil, anlaşılmış bir yaşam parçası.'
                      : 'Sembolik serbest bırakma sesiyle birlikte şu anki ağırlığı yeniden ölç.'}
                  </span>
                </div>
                <button
                  type="button"
                  className={releasedLoad ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                  onClick={handleSymbolicRelease}
                >
                  {releasedLoad ? <Check size={15} /> : <Heart size={15} />}
                  <span>{releasedLoad ? 'Bırakıldı' : 'Nefesle Serbest Bırak'}</span>
                </button>
              </div>

              <label className="slider-field" style={{ marginTop: 6 }}>
                <div className="label-between">
                  <span>Şifa adımı sonrası şu anki ağırlık</span>
                  <span className="soft-pill sage mono-num">
                    {intensityAfter} / 10
                    {intensityBefore > intensityAfter && ` (−${intensityBefore - intensityAfter})`}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={intensityAfter}
                  onChange={(e) => setIntensityAfter(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(2)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button type="button" className="btn-primary" onClick={goNext}>
                <span>Doğruluk Mührüne Geç</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: EPISTEMIC HONESTY SEAL & ROOM PIN */}
        {step === 4 && (
          <div className="excavation-card fade-in">
            <div>
              <span className="section-label">Sahte Anı Kalkanı · Dürüst Kayıt</span>
              <h2 className="step-title">Anına bir isim ve doğruluk etiketi ver</h2>
              <p className="step-sub">
                Zihin zaman zaman kırıntıların arasını hayal gücüyle tamamlayabilir. Ne kadarından
                emin olduğunu dürüstçe işaretlemek, gerçek anılarını güvenle takip etmeni sağlar.
              </p>
            </div>

            <label className="field-block">
              <span>Anı başlığı</span>
              <input
                type="text"
                className="text-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Koridordaki Sarı Lamba"
              />
            </label>

            <div className="field-section">
              <span className="section-label">Bu anının netlik düzeyi</span>
              <div className="perspective-grid">
                {(Object.keys(EPISTEMIC_META) as EpistemicStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`option-tile ${epistemicStatus === st ? 'active' : ''}`}
                    onClick={() => setEpistemicStatus(st)}
                  >
                    <strong>{EPISTEMIC_META[st].label}</strong>
                    <span>{EPISTEMIC_META[st].desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-row-2">
              <label className="field-block">
                <span>Mekan Tuvaline İğnele (Opsiyonel)</span>
                <select
                  className="select-input"
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                >
                  <option value="">Oda seçilmedi</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.placeName} · {r.floorName || 'Zemin Kat'} — {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-block">
                <span>Doğrulama notu (Opsiyonel)</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Örn: Anneme o halının rengini soracağım"
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                />
              </label>
            </div>

            <div className="inline-notice sage">
              <ShieldCheck size={16} />
              <span>
                Bu kayıt <strong>yalnızca kendi cihazında</strong> saklanır; hiçbir sunucuya
                gönderilmez.
              </span>
            </div>

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(3)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button type="button" className="btn-primary btn-lg" onClick={handleSave}>
                <Feather size={16} />
                <span>Anıyı Arşive Kaydet</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {showBilateral && (
        <BilateralProcessor
          oldFragment={rawFragment}
          adultTruth={adultTruthMismatch}
          durationSec={35}
          onComplete={() => {
            setBilateralCompleted(true);
            setShowBilateral(false);
            setIntensityAfter((prev) => Math.min(prev, Math.max(1, intensityBefore - 3)));
          }}
          onClose={() => setShowBilateral(false)}
        />
      )}
    </div>
  );
};
