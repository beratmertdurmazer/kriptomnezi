import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CloudRain,
  Compass,
  DoorOpen,
  Eye,
  Feather,
  Flame,
  Headphones,
  Heart,
  Lamp,
  Link2,
  MapPin,
  MessageCircle,
  Mic,
  Moon,
  Plus,
  RefreshCw,
  Square,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  User,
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
  EMOTION_CHIPS,
  EPISTEMIC_META,
  LIGHTING_LABELS,
  PERSPECTIVE_META,
  SENSORY_TAG_CHIPS,
} from '../data/cues';
import {
  findResonantMemories,
  generateDynamicDeepeners,
  getEmotionTailoredMismatches,
} from '../engine/localSynthesis';
import { ambientSound, SOUNDSCAPE_LABELS } from '../engine/ambientSound';
import {
  isSpeechDictationSupported,
  TurkishDictationController,
} from '../engine/speechDictation';
import { isVoiceMemoSupported, LocalVoiceRecorder } from '../engine/voiceMemo';
import {
  TranscribeProgress,
  transcribeVoiceMemoLocally,
} from '../engine/localTranscriber';
import { guidedVoice, isGuidedVoiceSupported } from '../engine/guidedVoice';
import { BodyMapSelector } from './BodyMapSelector';
import { BilateralProcessor } from './BilateralProcessor';

interface Props {
  seed?: ExcavationSeed;
  rooms: MemoryRoom[];
  existingMemories: MemoryEntry[];
  onSaveMemory: (entry: MemoryEntry) => void;
  onOpenGrounding: () => void;
  onCancel: () => void;
}

const DRAFT_KEY = 'kriptomnezi_draft_v1';

interface SavedDraft {
  step: number;
  agePeriod: AgePeriod;
  exactAgeHint: string;
  perspective: PerspectiveMode;
  lighting: LightingMood;
  sensoryTags: string[];
  bodySensations: BodySensationEntry[];
  rawFragment: string;
  deepenedDetail: string;
  emotions: string[];
  oldBelief: string;
  intensityBefore: number;
  adultTruthMismatch: string;
  dialogue: DialogueTurn[];
  compassionLetter: string;
  title: string;
}

function loadDraft(): SavedDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDraft;
    if (
      parsed &&
      ((parsed.rawFragment && parsed.rawFragment.trim().length > 0) ||
        (parsed.bodySensations && parsed.bodySensations.length > 0))
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore storage restriction
  }
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const STEPS = ['Nefes', 'Duyu & Beden', 'Kırıntı', 'Şifa', 'Kaydet'];

const STEP_VOICE_SCRIPTS = [
  'Önce bugünde güvende olduğunu hisset. Burundan derin bir nefes al ve yavaşça bırak.',
  'Şimdi o dönemin ışığını ve bedenindeki izleri seç. Olayı zorlama, sadece ortamı hisset.',
  'Zihnine düşen ham kırıntıyı yargılamadan anlat veya yaz.',
  'Şimdi bugünün gerçeğini seç ve 35 saniyelik çift yönlü şifa işlemini başlat.',
  'Harika bir çalışma yaptın. Şimdi bu anına bir isim ver ve arşivine kaydet.',
];

const SOUNDS: Array<{ id: SoundscapeId; icon: React.ReactNode }> = [
  { id: 'none', icon: <VolumeX size={14} /> },
  { id: 'rain', icon: <CloudRain size={14} /> },
  { id: 'hearth', icon: <Flame size={14} /> },
  { id: 'summer', icon: <Sun size={14} /> },
  { id: 'breeze', icon: <Wind size={14} /> },
];

const LIGHTING_VISUALS: Record<
  LightingMood,
  { icon: React.ReactNode; swatch: string; short: string }
> = {
  morning_sun: { icon: <Sunrise size={16} />, swatch: '#F5D58E', short: 'Sabah' },
  afternoon_warm: { icon: <Sun size={16} />, swatch: '#E8A95B', short: 'İkindi' },
  dusk_amber: { icon: <Sunset size={16} />, swatch: '#D47E4A', short: 'Gün Batımı' },
  rainy_grey: { icon: <CloudRain size={16} />, swatch: '#8DA9BD', short: 'Yağmurlu' },
  dim_lamp: { icon: <Lamp size={16} />, swatch: '#C99B4E', short: 'Loş Lamba' },
  night_shadow: { icon: <Moon size={16} />, swatch: '#4B5B78', short: 'Gece' },
};

const PERSPECTIVE_ICONS: Record<PerspectiveMode, React.ReactNode> = {
  child_85cm: <User size={15} />,
  doorway: <DoorOpen size={15} />,
  observer: <Eye size={15} />,
  inside: <Compass size={15} />,
};

export const ExcavationFlow: React.FC<Props> = ({
  seed,
  rooms,
  existingMemories,
  onSaveMemory,
  onOpenGrounding,
  onCancel,
}) => {
  const hasExplicitSeed = Boolean(
    seed?.roomId ||
      seed?.triggerCue ||
      (seed?.associationChain && seed.associationChain.length > 0) ||
      seed?.initialAgePeriod
  );
  const initialDraft = useMemo(
    () => (hasExplicitSeed ? null : loadDraft()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [restoredDraftBanner, setRestoredDraftBanner] = useState<boolean>(
    Boolean(initialDraft)
  );
  const [step, setStep] = useState(initialDraft?.step ?? 0);
  const [soundId, setSoundId] = useState<SoundscapeId>(seed?.suggestedSound ?? 'none');
  const [voiceGuideOn, setVoiceGuideOn] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'in1' | 'in2' | 'out'>('in1');

  // Step 1: Sensory & Multi-Zone Somatic context
  const [agePeriod, setAgePeriod] = useState<AgePeriod>(
    initialDraft?.agePeriod ?? seed?.initialAgePeriod ?? 'age_4_7'
  );
  const [exactAgeHint, setExactAgeHint] = useState(initialDraft?.exactAgeHint ?? '');
  const [perspective, setPerspective] = useState<PerspectiveMode>(
    initialDraft?.perspective ?? 'child_85cm'
  );
  const [lighting, setLighting] = useState<LightingMood>(
    initialDraft?.lighting ?? 'afternoon_warm'
  );
  const [sensoryTags, setSensoryTags] = useState<string[]>(initialDraft?.sensoryTags ?? []);
  const [customSensoryInput, setCustomSensoryInput] = useState('');
  const [showExtraSensory, setShowExtraSensory] = useState(false);
  const [bodySensations, setBodySensations] = useState<BodySensationEntry[]>(
    initialDraft?.bodySensations ?? []
  );

  // Step 2: Raw fragment + Hybrid Voice Recorder (MediaRecorder + optional tr-TR STT)
  const [rawFragment, setRawFragment] = useState(() =>
    initialDraft?.rawFragment
      ? initialDraft.rawFragment
      : seed?.associationChain && seed.associationChain.length > 0
        ? `${seed.triggerCue ? `${seed.triggerCue}: ` : ''}${seed.associationChain.join(', ')}... `
        : ''
  );
  const [interimText, setInterimText] = useState('');
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isLiveTranscribing, setIsLiveTranscribing] = useState(false);
  const [voiceElapsed, setVoiceElapsed] = useState(0);
  const [voiceBars, setVoiceBars] = useState<number[]>([0.2, 0.35, 0.25, 0.45, 0.3, 0.5, 0.28, 0.36, 0.22]);
  const [voiceMemoDataUrl, setVoiceMemoDataUrl] = useState<string | undefined>(undefined);
  const [voiceMemoDurationSec, setVoiceMemoDurationSec] = useState<number | undefined>(undefined);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeProgress, setTranscribeProgress] = useState<TranscribeProgress | null>(null);
  const [deepenerIdx, setDeepenerIdx] = useState(0);
  const [deepenedDetail, setDeepenedDetail] = useState(initialDraft?.deepenedDetail ?? '');

  // Step 3: Multi-emotions + Collapsible Dialogue/Letter + Bilateral
  const [emotions, setEmotions] = useState<string[]>(initialDraft?.emotions ?? ['Özlem']);
  const [customEmotionInput, setCustomEmotionInput] = useState('');
  const [oldBelief, setOldBelief] = useState(initialDraft?.oldBelief ?? '');
  const [intensityBefore, setIntensityBefore] = useState(initialDraft?.intensityBefore ?? 6);
  const [adultTruthMismatch, setAdultTruthMismatch] = useState(
    initialDraft?.adultTruthMismatch ?? ''
  );

  const [showDialogueDrawer, setShowDialogueDrawer] = useState(
    (initialDraft?.dialogue?.length ?? 0) > 0
  );
  const [dialogue, setDialogue] = useState<DialogueTurn[]>(initialDraft?.dialogue ?? []);
  const [dialogueSpeaker, setDialogueSpeaker] = useState<'adult' | 'inner_child'>('adult');
  const [dialogueInput, setDialogueInput] = useState('');

  const [showLetterDrawer, setShowLetterDrawer] = useState(
    Boolean(initialDraft?.compassionLetter)
  );
  const [compassionLetter, setCompassionLetter] = useState(
    initialDraft?.compassionLetter ?? ''
  );
  const [showBilateral, setShowBilateral] = useState(false);
  const [bilateralCompleted, setBilateralCompleted] = useState(false);
  const [releasedLoad, setReleasedLoad] = useState(false);
  const [intensityAfter, setIntensityAfter] = useState(3);

  // Step 4: Epistemic honesty, resonant links & room pin
  const [title, setTitle] = useState(initialDraft?.title ?? '');
  const [epistemicStatus, setEpistemicStatus] = useState<EpistemicStatus>('sensory_fragment');
  const [verificationNote, setVerificationNote] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(seed?.roomId ?? '');
  const [linkedMemoryIds, setLinkedMemoryIds] = useState<string[]>([]);

  const dictationRef = useRef<TurkishDictationController | null>(null);
  const recorderRef = useRef<LocalVoiceRecorder | null>(null);
  const sttProducedTextRef = useRef(false);
  const voiceMemoSupported = isVoiceMemoSupported();
  const speechSupported = isSpeechDictationSupported();
  const voiceSupported = isGuidedVoiceSupported();

  // Zero-AI Local Synthesis Engine outputs
  const dynamicDeepeners = useMemo(
    () =>
      generateDynamicDeepeners({
        rawFragment,
        bodySensations,
        lighting,
        perspective,
        agePeriod,
        triggerCue: seed?.triggerCue,
        roomLabel: seed?.roomLabel,
      }),
    [rawFragment, bodySensations, lighting, perspective, agePeriod, seed?.triggerCue, seed?.roomLabel]
  );

  const tailoredMismatches = useMemo(
    () => getEmotionTailoredMismatches(emotions),
    [emotions]
  );

  const resonantMatches = useMemo(
    () =>
      findResonantMemories(
        {
          rawFragment,
          bodySensations,
          emotions,
          roomId: selectedRoomId || undefined,
          lighting,
          agePeriod,
        },
        existingMemories
      ),
    [rawFragment, bodySensations, emotions, selectedRoomId, lighting, agePeriod, existingMemories]
  );

  // Auto-save text/selection draft to sessionStorage
  useEffect(() => {
    if (!rawFragment.trim() && bodySensations.length === 0) return;
    try {
      const payload: SavedDraft = {
        step,
        agePeriod,
        exactAgeHint,
        perspective,
        lighting,
        sensoryTags,
        bodySensations,
        rawFragment,
        deepenedDetail,
        emotions,
        oldBelief,
        intensityBefore,
        adultTruthMismatch,
        dialogue,
        compassionLetter,
        title,
      };
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota
    }
  }, [
    step,
    agePeriod,
    exactAgeHint,
    perspective,
    lighting,
    sensoryTags,
    bodySensations,
    rawFragment,
    deepenedDetail,
    emotions,
    oldBelief,
    intensityBefore,
    adultTruthMismatch,
    dialogue,
    compassionLetter,
    title,
  ]);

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
      recorderRef.current?.cancel();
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
    setDialogueSpeaker((s) => (s === 'adult' ? 'inner_child' : 'adult'));
  };

  const runLocalTranscription = async (dataUrl: string) => {
    setVoiceError(null);
    setIsTranscribing(true);
    setTranscribeProgress({ phase: 'decoding' });
    try {
      const text = await transcribeVoiceMemoLocally(dataUrl, (p) => {
        setTranscribeProgress(p);
      });
      if (text) {
        setRawFragment((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
      } else {
        setVoiceError('Kayıtta konuşma algılanamadı; biraz daha yakın konuşup tekrar deneyebilirsin.');
      }
    } catch {
      setVoiceError(
        'Yerel ses modeli şu an yüklenemedi (internet bağlantını kontrol et). Ses kaydın güvende, dilediğin an tekrar deneyebilirsin.'
      );
    } finally {
      setIsTranscribing(false);
      setTranscribeProgress(null);
    }
  };

  /**
   * Unstoppable Hybrid Voice Capture:
   * 1. Always captures 100% local offline audio memo + live dancing waveform via MediaRecorder.
   * 2. Simultaneously attempts tr-TR Web Speech live dictation silently in parallel.
   * 3. If browser STT produced no text when recording stops, automatically transcribes locally
   *    inside the browser via quantized Whisper (Web Worker) — audio never leaves the device!
   */
  const stopVoiceCapture = async () => {
    dictationRef.current?.stop();
    setIsLiveTranscribing(false);
    setInterimText('');
    setIsRecordingVoice(false);

    if (recorderRef.current) {
      const result = await recorderRef.current.stop();
      recorderRef.current = null;
      if (result) {
        setVoiceMemoDataUrl(result.dataUrl);
        setVoiceMemoDurationSec(result.durationSec);
        if (!sttProducedTextRef.current) {
          void runLocalTranscription(result.dataUrl);
        }
      }
    }
  };

  const toggleVoiceCapture = async () => {
    setVoiceError(null);
    if (isRecordingVoice) {
      await stopVoiceCapture();
      return;
    }

    guidedVoice.stop();
    setVoiceElapsed(0);
    sttProducedTextRef.current = false;

    // 1. Start 100% offline MediaRecorder + live waveform
    let memoStarted = false;
    if (voiceMemoSupported) {
      const rec = new LocalVoiceRecorder();
      recorderRef.current = rec;
      memoStarted = await rec.start({
        onLevel: (bars) => setVoiceBars(bars),
        onTick: (sec) => setVoiceElapsed(sec),
        onError: (msg) => setVoiceError(msg),
      });
    }

    // 2. Try browser live Turkish dictation in parallel (non-blocking if unsupported/offline)
    let sttStarted = false;
    if (speechSupported) {
      const ctrl = new TurkishDictationController();
      dictationRef.current = ctrl;
      sttStarted = ctrl.start({
        onFinalText: (chunk) => {
          sttProducedTextRef.current = true;
          setRawFragment((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
        },
        onInterimText: (chunk) => setInterimText(chunk),
        onStateChange: (listening) => setIsLiveTranscribing(listening),
        onError: (msg, code) => {
          // Only show error if local MediaRecorder ALSO didn't start!
          if (!memoStarted && code !== 'no-speech') {
            setVoiceError(msg);
          }
        },
      });
    }

    if (memoStarted || sttStarted) {
      setIsRecordingVoice(true);
    } else if (!voiceMemoSupported && !speechSupported) {
      setVoiceError('Bu cihazda ses kaydı desteklenmiyor; yazarak devam edebilirsin.');
    }
  };

  const handleSymbolicRelease = () => {
    setReleasedLoad(true);
    setIntensityAfter((prev) => Math.min(prev, Math.max(1, intensityBefore - 3)));
    void ambientSound.playBowlChime(293.66);
  };

  const goNext = async () => {
    if (isRecordingVoice) {
      await stopVoiceCapture();
    }
    if (step === 3 && !title.trim()) {
      const roomName = rooms.find((r) => r.id === selectedRoomId)?.name;
      const autoTitle =
        seed?.triggerCue ||
        (roomName ? `${roomName} Anısı` : rawFragment.trim().split(/\s+/).slice(0, 5).join(' ')) ||
        (voiceMemoDataUrl ? 'Sesli Anı Kaydı' : 'İsimsiz Anı Kırıntısı');
      setTitle(autoTitle);
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleResetDraft = () => {
    clearDraft();
    setRestoredDraftBanner(false);
    setStep(0);
    setAgePeriod(seed?.initialAgePeriod ?? 'age_4_7');
    setExactAgeHint('');
    setPerspective('child_85cm');
    setLighting('afternoon_warm');
    setSensoryTags([]);
    setBodySensations([]);
    setRawFragment('');
    setDeepenedDetail('');
    setVoiceMemoDataUrl(undefined);
    setVoiceMemoDurationSec(undefined);
    setEmotions(['Özlem']);
    setOldBelief('');
    setIntensityBefore(6);
    setAdultTruthMismatch('');
    setDialogue([]);
    setCompassionLetter('');
    setTitle('');
    setLinkedMemoryIds([]);
  };

  const toggleResonantLink = (id: string) => {
    setLinkedMemoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    dictationRef.current?.stop();
    recorderRef.current?.cancel();
    guidedVoice.stop();
    ambientSound.stop();
    clearDraft();
    const room = rooms.find((r) => r.id === selectedRoomId);
    const now = Date.now();
    const cleanText = rawFragment.trim();
    const entry: MemoryEntry = {
      id: `mem-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim() || seed?.triggerCue || (voiceMemoDataUrl ? 'Sesli Anı Kaydı' : 'Derin Anı Kırıntısı'),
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
      rawFragment: cleanText || 'Sesli anı kaydı olarak saklandı.',
      deepenedDetail: deepenedDetail.trim() || undefined,
      voiceMemoDataUrl,
      voiceMemoDurationSec,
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
      linkedMemoryIds,
      followUps: [],
    };
    onSaveMemory(entry);
  };

  const canLeaveFragmentStep = rawFragment.trim().length >= 4 || Boolean(voiceMemoDataUrl);

  return (
    <div className="session-overlay" role="dialog" aria-modal="true" aria-label="Güvenli Anı Kazısı">
      <header className="session-topbar">
        <div className="step-dots-bar" aria-label="Adım ilerleyişi">
          {STEPS.map((label, idx) => (
            <div
              key={label}
              className={`step-dot-item ${idx === step ? 'active' : idx < step ? 'done' : ''}`}
            >
              <span className="step-dot-circle">{idx < step ? <Check size={11} /> : idx + 1}</span>
              <span className="step-dot-label">{label}</span>
            </div>
          ))}
        </div>

        <div className="header-actions">
          {voiceSupported && (
            <button
              type="button"
              className={`chip-btn ${voiceGuideOn ? 'active' : ''}`}
              onClick={handleToggleVoiceGuide}
              title="Sesli Rehber"
            >
              {voiceGuideOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span className="hide-xs">Rehber</span>
            </button>
          )}
          <button type="button" className="btn-grounding btn-sm" onClick={onOpenGrounding}>
            <Wind size={14} />
            <span>Nefes</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              dictationRef.current?.stop();
              recorderRef.current?.cancel();
              guidedVoice.stop();
              ambientSound.stop();
              clearDraft();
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
        {restoredDraftBanner && (
          <div className="inline-notice sage draft-banner">
            <span>Yarım kalan taslağın kurtarıldı.</span>
            <button type="button" className="link-btn" onClick={handleResetDraft}>
              Sıfırla
            </button>
          </div>
        )}

        {/* STEP 0: ANIMATED BREATH & SOUND STUDIO */}
        {step === 0 && (
          <div className="excavation-card fade-in">
            <div className="breath-stage compact">
              <div className="breath-halo-wrap">
                <span
                  className={`breath-halo-ring r1 ${breathPhase}`}
                  aria-hidden="true"
                />
                <span
                  className={`breath-halo-ring r2 ${breathPhase}`}
                  aria-hidden="true"
                />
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
              </div>
              <h2 className="step-title">
                {breathPhase === 'in1' && 'Derin nefes al...'}
                {breathPhase === 'in2' && 'Üstüne kısa ekle...'}
                {breathPhase === 'out' && 'Yavaşça bırak.'}
              </h2>
              <p className="step-sub">İstersen sakin bir ortam sesi seçip devam et.</p>
            </div>

            <div className="sound-row">
              {SOUNDS.map(({ id, icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`chip-btn sound-chip ${soundId === id ? 'active' : ''}`}
                  onClick={() => void handleSelectSound(id)}
                >
                  {icon}
                  <span>{SOUNDSCAPE_LABELS[id]}</span>
                  {soundId === id && id !== 'none' && (
                    <span className="mini-eq" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="step-nav">
              {seed?.roomLabel || seed?.triggerCue ? (
                <span className="soft-pill amber">
                  <MapPin size={12} /> {seed.roomLabel || seed.triggerCue}
                </span>
              ) : (
                <span className="step-hint">Acele yok · Kendi ritminde</span>
              )}
              <button type="button" className="btn-primary btn-lg" onClick={() => void goNext()}>
                <span>Hazırım</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 1: VISUAL SENSORY & FULL-BODY MAP */}
        {step === 1 && (
          <div className="excavation-card fade-in">
            <h2 className="step-title">O anın ışığını ve bedenindeki izi seç</h2>

            <div className="field-section">
              <span className="section-label">Işık ve atmosfer</span>
              <div className="lighting-visual-grid">
                {(Object.keys(LIGHTING_LABELS) as LightingMood[]).map((l) => {
                  const vis = LIGHTING_VISUALS[l];
                  return (
                    <button
                      key={l}
                      type="button"
                      className={`lighting-tile ${lighting === l ? 'active' : ''}`}
                      onClick={() => setLighting(l)}
                    >
                      <span
                        className="lighting-swatch"
                        style={{ backgroundColor: vis.swatch }}
                        aria-hidden="true"
                      />
                      <span className="lighting-icon">{vis.icon}</span>
                      <strong>{vis.short}</strong>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field-section">
              <span className="section-label">Dönem</span>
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
            </div>

            <div className="field-section">
              <span className="section-label">Bakış açısı</span>
              <div className="perspective-grid compact-persp">
                {(Object.keys(PERSPECTIVE_META) as PerspectiveMode[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`option-tile icon-option-tile ${perspective === p ? 'active' : ''}`}
                    onClick={() => setPerspective(p)}
                  >
                    <span className="option-tile-icon">{PERSPECTIVE_ICONS[p]}</span>
                    <div>
                      <strong>{PERSPECTIVE_META[p].label}</strong>
                      <span>{PERSPECTIVE_META[p].hint}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* FULL MULTI-ZONE BODY MAP */}
            <BodyMapSelector entries={bodySensations} onChange={setBodySensations} />

            {/* OPTIONAL SENSORY TAGS COLLAPSIBLE */}
            <div className="optional-drawer">
              <button
                type="button"
                className="drawer-toggle-btn"
                onClick={() => setShowExtraSensory((v) => !v)}
              >
                <span>
                  Ek duyu &amp; yaş detayı {sensoryTags.length > 0 && `(${sensoryTags.length})`}
                </span>
                <ChevronDown
                  size={15}
                  style={{
                    transform: showExtraSensory ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.16s ease',
                  }}
                />
              </button>

              {showExtraSensory && (
                <div className="drawer-body fade-in">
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
                      placeholder="Özel duyu ekle (ör. naftalin)..."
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
                  <input
                    type="text"
                    className="text-input"
                    style={{ minHeight: 38, fontSize: '0.84rem' }}
                    placeholder="Tahmini yaş / yıl (ör. 3.5 yaş, 2002 yazı)"
                    value={exactAgeHint}
                    onChange={(e) => setExactAgeHint(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(0)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button type="button" className="btn-primary" onClick={() => void goNext()}>
                <span>Kırıntıya Geç</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: HYBRID VOICE STUDIO + RAW FRAGMENT */}
        {step === 2 && (
          <div className="excavation-card fade-in">
            <h2 className="step-title">Aklına düşen kırıntıyı anlat veya yaz</h2>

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

            {/* HYBRID VOICE STUDIO — ALWAYS WORKS OFFLINE */}
            <div className={`voice-studio-bar ${isRecordingVoice ? 'recording' : ''}`}>
              <div className="voice-studio-left">
                <button
                  type="button"
                  className={`voice-record-btn ${isRecordingVoice ? 'recording' : ''}`}
                  onClick={() => void toggleVoiceCapture()}
                >
                  {isRecordingVoice ? <Square size={14} /> : <Mic size={16} />}
                  <span>{isRecordingVoice ? 'Kaydı Bitir' : 'Sesle Anlat'}</span>
                </button>

                {isRecordingVoice ? (
                  <div className="voice-live-status">
                    <div className="voice-waveform" aria-hidden="true">
                      {voiceBars.map((level, i) => (
                        <span
                          key={i}
                          className="wave-bar"
                          style={{ height: `${Math.round(level * 26)}px` }}
                        />
                      ))}
                    </div>
                    <span className="mono-num voice-timer">{formatTimer(voiceElapsed)}</span>
                    <span className="voice-mode-tag">
                      {isLiveTranscribing ? 'Ses + canlı yazı' : 'Ses kaydediliyor'}
                    </span>
                  </div>
                ) : (
                  <span className="voice-idle-hint">
                    Gözlerin kapalı konuş — sesin doğrudan cihazına kaydedilir.
                  </span>
                )}
              </div>
            </div>

            {voiceError && <div className="inline-notice amber">{voiceError}</div>}

            {voiceMemoDataUrl && !isRecordingVoice && (
              <div className="voice-memo-stack fade-in">
                <div className="voice-memo-player">
                  <span className="soft-pill sage mono-num">
                    <Mic size={12} /> {formatTimer(voiceMemoDurationSec ?? 1)}
                  </span>
                  <audio controls src={voiceMemoDataUrl} className="memo-audio-el" />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={isTranscribing}
                    onClick={() => void runLocalTranscription(voiceMemoDataUrl)}
                    title="Ses kaydını cihazında Türkçe metne çevir"
                  >
                    <Sparkles size={13} />
                    <span>{isTranscribing ? 'Çevriliyor...' : 'Metne Dök'}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => {
                      setVoiceMemoDataUrl(undefined);
                      setVoiceMemoDurationSec(undefined);
                    }}
                    aria-label="Ses kaydını sil"
                    title="Ses kaydını sil"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {isTranscribing && (
                  <div className="transcribe-status-bar fade-in">
                    <div className="transcribe-status-row">
                      <span>
                        {transcribeProgress?.phase === 'downloading'
                          ? `Yerel Türkçe ses modeli indiriliyor (%${transcribeProgress.percent ?? 1}) — sadece ilk seferde`
                          : transcribeProgress?.phase === 'transcribing'
                            ? 'Konuşman cihazında Türkçe metne çevriliyor...'
                            : 'Ses hazırlanıyor...'}
                      </span>
                    </div>
                    <div className="transcribe-progress-track">
                      <div
                        className={`transcribe-progress-fill ${
                          transcribeProgress?.phase === 'downloading' ? '' : 'indeterminate'
                        }`}
                        style={
                          transcribeProgress?.phase === 'downloading'
                            ? { width: `${transcribeProgress.percent ?? 5}%` }
                            : undefined
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="notebook-box">
              <textarea
                className="notebook-textarea"
                rows={5}
                placeholder="Kısa bir renk, koku, ses ya da sahne... (Örn: Koridorda sarı lamba, kapı aralık...)"
                value={rawFragment}
                onChange={(e) => setRawFragment(e.target.value)}
              />
              {interimText && <div className="interim-line">Algılanıyor: {interimText}</div>}
            </div>

            <div className="deepener-box">
              <div className="section-header-row">
                <span className="soft-pill sage">
                  <Compass size={13} /> Sana Özel Dinamik Derinleştirici
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() =>
                    setDeepenerIdx((i) => (i + 1) % Math.max(1, dynamicDeepeners.length))
                  }
                >
                  <RefreshCw size={13} /> ({(deepenerIdx % dynamicDeepeners.length) + 1}/
                  {dynamicDeepeners.length})
                </button>
              </div>
              <p className="deepener-question">
                {dynamicDeepeners[deepenerIdx % dynamicDeepeners.length]}
              </p>
              <textarea
                className="text-input"
                rows={2}
                placeholder="Yeni beliren detay (opsiyonel)..."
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
                disabled={!canLeaveFragmentStep}
                onClick={() => void goNext()}
              >
                <span>Şifa Adımına Geç</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: STREAMLINED HEALING & BILATERAL */}
        {step === 3 && (
          <div className="excavation-card fade-in">
            <h2 className="step-title">Yükü hafiflet ve bugüne getir</h2>

            {/* 1. Emotions + Intensity Before */}
            <div className="field-section">
              <span className="section-label">Duygular</span>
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
                  placeholder="Başka duygu ekle..."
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
              <label className="slider-field" style={{ marginTop: 4 }}>
                <div className="label-between">
                  <span>Başlangıç ağırlığı</span>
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

            {/* 2. Tailored Adult Truth */}
            <div className="field-section">
              <span className="section-label">Bugünün gerçeği (Dokun veya yaz)</span>
              <div className="starter-chips">
                {tailoredMismatches.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className={`starter-card ${adultTruthMismatch === prompt ? 'active' : ''}`}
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
                placeholder="Kendi gerçeğini yazabilirsin..."
                value={adultTruthMismatch}
                onChange={(e) => setAdultTruthMismatch(e.target.value)}
              />
            </div>

            {/* 3. 35s BILATERAL STEREO PROCESSOR */}
            <div className={`bilateral-launch-card ${bilateralCompleted ? 'done' : ''}`}>
              <div className="bilateral-launch-info">
                <div className="bilateral-mini-track" aria-hidden="true">
                  <span className="bilateral-mini-dot" />
                </div>
                <div>
                  <strong>
                    {bilateralCompleted
                      ? '35 sn Çift Yönlü Şifa Tamamlandı ✓'
                      : '35 sn Çift Yönlü (Bilateral) Şifa'}
                  </strong>
                  <span>Sol–sağ göz takibi ve stereo tınıyla sinir sistemini rahatlat.</span>
                </div>
              </div>
              <button
                type="button"
                className={bilateralCompleted ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'}
                onClick={() => setShowBilateral(true)}
              >
                <Headphones size={14} />
                <span>{bilateralCompleted ? 'Tekrar' : 'Başlat'}</span>
              </button>
            </div>

            {/* 4. OPTIONAL COLLAPSIBLE DRAWERS: DIALOGUE & COMPASSION LETTER */}
            <div className="optional-drawers-row">
              <div className="optional-drawer">
                <button
                  type="button"
                  className="drawer-toggle-btn"
                  onClick={() => setShowDialogueDrawer((v) => !v)}
                >
                  <span className="drawer-title-inline">
                    <MessageCircle size={14} /> Jung İç Diyalog {dialogue.length > 0 && `(${dialogue.length})`}
                  </span>
                  <ChevronDown
                    size={15}
                    style={{
                      transform: showDialogueDrawer ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.16s ease',
                    }}
                  />
                </button>
                {showDialogueDrawer && (
                  <div className="drawer-body fade-in">
                    {dialogue.length > 0 && (
                      <div className="dialogue-thread">
                        {dialogue.map((turn, i) => (
                          <div key={i} className={`dialogue-bubble ${turn.speaker}`}>
                            <span className="dialogue-speaker">
                              {turn.speaker === 'adult' ? 'Yetişkin Ben' : 'Küçük Halim'}
                            </span>
                            <p>{turn.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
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
                        style={{ minHeight: 38, fontSize: '0.84rem' }}
                        placeholder={
                          dialogueSpeaker === 'adult'
                            ? 'Şu an orada neye ihtiyacın var?'
                            : 'Küçük halinin cevabı...'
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
                )}
              </div>

              <div className="optional-drawer">
                <button
                  type="button"
                  className="drawer-toggle-btn"
                  onClick={() => setShowLetterDrawer((v) => !v)}
                >
                  <span className="drawer-title-inline">
                    <Heart size={14} /> Şefkat Cümlesi &amp; Eski İnanç
                  </span>
                  <ChevronDown
                    size={15}
                    style={{
                      transform: showLetterDrawer ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.16s ease',
                    }}
                  />
                </button>
                {showLetterDrawer && (
                  <div className="drawer-body fade-in">
                    <input
                      type="text"
                      className="text-input"
                      style={{ minHeight: 38, fontSize: '0.84rem' }}
                      placeholder="O günkü sessiz inanç (ör. Yalnız kaldım)..."
                      value={oldBelief}
                      onChange={(e) => setOldBelief(e.target.value)}
                    />
                    <div className="notebook-box warm">
                      <textarea
                        className="notebook-textarea"
                        rows={2}
                        placeholder="Küçük haline şefkat cümlesi..."
                        value={compassionLetter}
                        onChange={(e) => setCompassionLetter(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 5. Symbolic Release & Intensity After */}
            <div className={`release-box ${releasedLoad ? 'released' : ''}`}>
              <div>
                <strong>
                  {releasedLoad ? 'Yük serbest bırakıldı ✓' : 'Derin bir nefesle yükü bırak'}
                </strong>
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

            <label className="slider-field">
              <div className="label-between">
                <span>Şu anki ağırlık</span>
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

            <div className="step-nav">
              <button type="button" className="btn-subtle" onClick={() => setStep(2)}>
                <ArrowLeft size={15} /> Geri
              </button>
              <button type="button" className="btn-primary" onClick={() => void goNext()}>
                <span>Kayda Geç</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: EPISTEMIC SEAL & RESONANT LINKS */}
        {step === 4 && (
          <div className="excavation-card fade-in">
            <h2 className="step-title">Başlık ver ve güvenle mühürle</h2>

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
              <span className="section-label">Netlik düzeyi</span>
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
                <span>Mekana İğnele</span>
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
                <span>Doğrulama notu</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Örn: Anneme soracağım"
                  value={verificationNote}
                  onChange={(e) => setVerificationNote(e.target.value)}
                />
              </label>
            </div>

            {resonantMatches.length > 0 && (
              <div className="resonant-box">
                <span className="soft-pill sage" style={{ alignSelf: 'flex-start' }}>
                  <Link2 size={12} /> Arşivinde Ortak İz Bulundu
                </span>
                <div className="resonant-list">
                  {resonantMatches.map(({ memory, reasons }) => {
                    const isLinked = linkedMemoryIds.includes(memory.id);
                    return (
                      <div key={memory.id} className="resonant-item-card">
                        <div>
                          <strong>{memory.title}</strong>
                          <span>{reasons.join(' · ')}</span>
                        </div>
                        <button
                          type="button"
                          className={`chip-btn ${isLinked ? 'active' : ''}`}
                          onClick={() => toggleResonantLink(memory.id)}
                        >
                          {isLinked ? 'Bağlandı ✓' : '+ Bağla'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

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
