export type AgePeriod =
  | 'age_2_4'
  | 'age_4_7'
  | 'age_7_12'
  | 'teen'
  | 'adult'
  | 'unsure';

export type EpistemicStatus =
  | 'sensory_fragment'
  | 'clear_memory'
  | 'verified_external'
  | 'possibly_told';

export type PerspectiveMode = 'child_85cm' | 'doorway' | 'observer' | 'inside';

export type LightingMood =
  | 'morning_sun'
  | 'afternoon_warm'
  | 'dusk_amber'
  | 'rainy_grey'
  | 'dim_lamp'
  | 'night_shadow';

export type SenseCategory = 'home_light' | 'smell_taste' | 'sound_era' | 'touch_body' | 'childhood';

export type SoundscapeId = 'none' | 'rain' | 'hearth' | 'summer' | 'breeze';

export type BodyZone =
  | 'head'
  | 'face_jaw'
  | 'throat'
  | 'shoulders'
  | 'chest'
  | 'stomach'
  | 'hands'
  | 'legs_feet';

export interface BodySensationEntry {
  zone: BodyZone;
  sensations: string[];
  customNote?: string;
}

export interface DialogueTurn {
  speaker: 'adult' | 'inner_child';
  text: string;
}

export type MapItemKind = 'room' | 'object' | 'person' | 'window';

export type MapItemTint = 'sage' | 'amber' | 'sky' | 'neutral';

export interface SketchStroke {
  id: string;
  points: Array<[number, number]>; // 0..100 percentage coordinates
}

export interface PlaceMeta {
  photoDataUrl?: string;
  strokes: SketchStroke[];
}

export interface SensoryCue {
  id: string;
  label: string;
  category: SenseCategory;
  prompt: string;
  smellTask?: string;
  suggestedSound?: SoundscapeId;
}

export interface MemoryRoom {
  id: string;
  placeName: string;
  floorName?: string;
  name: string;
  icon: string;
  kind?: MapItemKind;
  tint?: MapItemTint;
  coordSpace?: 'px';
  x: number; // world px (unbounded infinite canvas)
  y: number; // world px (unbounded infinite canvas)
  w: number; // world px
  h: number; // world px
  note?: string;
}

export interface JournalFollowUp {
  id: string;
  createdAt: number;
  text: string;
}

export interface MemoryEntry {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  agePeriod: AgePeriod;
  exactAgeHint?: string;
  roomId?: string;
  roomLabel?: string;
  triggerCue?: string;
  associationChain?: string[];

  // Cognitive Interview sensory & somatic context
  perspective: PerspectiveMode;
  lighting: LightingMood;
  sensoryTags: string[];
  bodySensations?: BodySensationEntry[];
  /** Legacy single-zone fields kept optional for backward compatibility */
  bodyZone?: BodyZone;
  bodySensation?: string;
  rawFragment: string;
  deepenedDetail?: string;
  voiceMemoDataUrl?: string;
  voiceMemoDurationSec?: number;

  // Ecker Memory Reconsolidation + Jungian Active Imagination + Bilateral + Pennebaker
  initialEmotion: string;
  emotions?: string[];
  oldBelief?: string;
  intensityBefore: number; // 1..10
  adultTruthMismatch?: string;
  activeDialogue?: DialogueTurn[];
  compassionLetter?: string;
  bilateralCompleted?: boolean;
  releasedLoad: boolean;
  intensityAfter: number; // 1..10

  // Anti-False-Memory Epistemic Safeguard
  epistemicStatus: EpistemicStatus;
  verificationNote?: string;

  // Linked fragments & Pennebaker multi-day revisit logs
  linkedMemoryIds: string[];
  followUps: JournalFollowUp[];
}

export type AppTab = 'home' | 'map' | 'cues' | 'archive';

export interface ExcavationSeed {
  roomId?: string;
  roomLabel?: string;
  triggerCue?: string;
  suggestedSound?: SoundscapeId;
  initialAgePeriod?: AgePeriod;
  associationChain?: string[];
}
