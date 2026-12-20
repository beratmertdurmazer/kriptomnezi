import {
  AgePeriod,
  BodySensationEntry,
  LightingMood,
  MemoryEntry,
  PerspectiveMode,
} from '../types';
import { BODY_ZONE_LABELS } from '../components/BodyMapSelector';
import { AGE_PERIOD_LABELS, LIGHTING_LABELS } from '../data/cues';

export interface DeepenerContext {
  rawFragment: string;
  bodySensations: BodySensationEntry[];
  lighting: LightingMood;
  perspective: PerspectiveMode;
  agePeriod: AgePeriod;
  triggerCue?: string;
  roomLabel?: string;
}

export interface ResonantMatch {
  memory: MemoryEntry;
  score: number;
  reasons: string[];
}

export interface HealingSynthesis {
  headline: string;
  somaticReflection: string;
  emotionalShiftNote: string;
  nextCadenceAdvice: string;
}

const LEXICAL_ANCHORS: Array<{
  pattern: RegExp;
  label: string;
  question: string;
}> = [
  {
    pattern: /\bkapı|\bkoridor|\beşik/i,
    label: 'kapı / koridor',
    question:
      'Yazdığın kapı veya koridor detayında bir an kal: Kapı aralık mı yoksa tamamen kapalı mı; kulağın içeriden gelen bir seste mi, dışarıdan gelecek bir ayak sesinde mi?',
  },
  {
    pattern: /\bışık|\blamba|\bgölge|\bkaranlık|\bsarı/i,
    label: 'ışık / gölge',
    question:
      'O ışığın veya gölgenin düştüğü yüzeye bak: Duvarın dokusu, perdenin hareketi ya da tavandaki şekiller sana o saatin günün hangi vakti olduğunu fısıldıyor?',
  },
  {
    pattern: /\bses|\bkonuş|\bfısıl|\bbağır|\bsessiz|\bçay|\bmüzik|\bradyo|\btelefon/i,
    label: 'ses / sessizlik',
    question:
      'Ortamda duyduğun o ses (veya sessizlik) yakından mı geliyor, yoksa başka bir odadan boğuk şekilde mi ulaşıyor? O ses yükselince veya kesilince bedeninde ne değişiyor?',
  },
  {
    pattern: /\bkoku|\bmandalina|\bsabun|\bekmek|\btoprak|\byemek|\bçaydanlık|\bkolonya/i,
    label: 'koku',
    question:
      'Bahsettiğin o kokuyu burnunun ucunda 3 saniye tut: Bu koku sana o an evin hangi bölümünde olduğunu ve mevsimin sıcak mı serin mi olduğunu hatırlatıyor mu?',
  },
  {
    pattern: /\bbekle|\byalnız|\bgit|\bkal|\bkimse/i,
    label: 'bekleyiş / yalnızlık',
    question:
      'O bekleyiş anında gözlerin en çok hangi noktaya kilitliydi? Pencereye, kapı koluna, yoksa kendi ellerine mi bakıyordun?',
  },
  {
    pattern: /\bhalı|\bzemin|\btaş|\byatak|\bbattaniye|\bsoğuk|\bsıcak|\bmasa|\bkoltuk/i,
    label: 'zemin / doku',
    question:
      'Teninin temas ettiği o yüzeyi (zemin, halı, battaniye ya da masa) yeniden hisset: Altında sert mi yumuşak mı, ılık mı serin mi bir his var?',
  },
  {
    pattern: /\bpencere|\bbalkon|\byağmur|\bsokak|\bbahçe|\bağaç|\brüzgar/i,
    label: 'pencere / dışarısı',
    question:
      'Pencereden veya dışarıdan içeriye süzülen havayı fark et: Camın arkasından görünen en net şekil, renk veya hareket ne?',
  },
];

/**
 * Generates strictly non-leading, personalized Cognitive Interview deepener questions
 * woven directly from the user's own text, multi-zone body sensations, lighting, and perspective.
 * 100% offline, deterministic, zero AI hallucination / false-memory risk.
 */
export function generateDynamicDeepeners(ctx: DeepenerContext): string[] {
  const questions: string[] = [];

  // 1. Mirror concrete sensory anchors the user ACTUALLY wrote (zero invention!)
  const text = ctx.rawFragment || '';
  for (const rule of LEXICAL_ANCHORS) {
    if (rule.pattern.test(text)) {
      questions.push(rule.question);
    }
    if (questions.length >= 2) break;
  }

  // 2. Multi-zone somatic cross-questioning
  if (ctx.bodySensations.length >= 2) {
    const first = ctx.bodySensations[0];
    const second = ctx.bodySensations[1];
    const z1 = BODY_ZONE_LABELS[first.zone];
    const z2 = BODY_ZONE_LABELS[second.zone];
    const s1 = first.sensations[0] ? ` (${first.sensations[0].toLowerCase()})` : '';
    const s2 = second.sensations[0] ? ` (${second.sensations[0].toLowerCase()})` : '';
    questions.push(
      `${z1}${s1} ile ${z2}${s2} hissini aynı anda fark et: Hangisi daha önce başladı? İki noktaya nefes verirken o sahnede gözüne çarpan yeni bir nesne var mı?`
    );
  } else if (ctx.bodySensations.length === 1) {
    const b = ctx.bodySensations[0];
    const z = BODY_ZONE_LABELS[b.zone];
    const s = b.sensations.length > 0 ? b.sensations.join(' ve ').toLowerCase() : 'bu his';
    questions.push(
      `${z} bölgesindeki ${s} hissinin içinde 5 saniye kal: Bu bedensel hissin hemen öncesinde odada veya çevrende ne değişti?`
    );
  }

  // 3. Perspective + Lighting + Room specific Cognitive Interview prompt
  const lightLabel = LIGHTING_LABELS[ctx.lighting].toLowerCase();
  if (ctx.perspective === 'child_85cm') {
    questions.push(
      `85 cm çocuk boyundan ${lightLabel} altında etrafa bak: Senin göz hizanda duran (masa kenarı, kapı kolu, koltuk eteği gibi) en yakın nesne ne?`
    );
  } else {
    questions.push(
      `${ctx.roomLabel ? `${ctx.roomLabel} içinde` : 'Bu sahnede'} ${lightLabel} varken filmi 10 saniye geriye sar: Bu andan hemen önce ortamda nasıl bir hareket vardı?`
    );
  }

  // 4. Reverse-order / sensory peripheral fallback (Fisher & Geiselman Cognitive Interview)
  questions.push(
    'Sahneyi en sonundan başına doğru ters sırada izle: En arka planda kalan, ilk bakışta önemsiz gibi görünen küçük bir ses veya renk yakalayabiliyor musun?'
  );

  if (ctx.agePeriod === 'age_2_4') {
    questions.push(
      '4 yaş öncesi izler hikaye olarak değil duyusal kırıntı olarak gelir: Bir yüz ya da olay aramak yerine sadece sıcaklık, koku, ışık yönü veya tuttuğun bir doku parçasına odaklan.'
    );
  }

  return Array.from(new Set(questions));
}

/**
 * Tailors grounded adult-truth (Ecker mismatch) starter cards to the user's selected emotions.
 */
export function getEmotionTailoredMismatches(emotions: string[]): string[] {
  const lowered = emotions.map((e) => e.toLocaleLowerCase('tr-TR'));
  const tailored: string[] = [];

  if (lowered.some((e) => e.includes('yalnız') || e.includes('terk'))) {
    tailored.push(
      'O gün gerçekten yalnız ve küçüktüm; ama bugün kendi yanımda durabilen, kendimi asla terk etmeyen yetişkin bir ben varım.'
    );
  }
  if (lowered.some((e) => e.includes('korku') || e.includes('tedirgin'))) {
    tailored.push(
      'O günkü tehdit veya belirsizlik geçmişte kaldı. Şu an bu odadayım, bedenim güvende ve kendi kararlarımı verebiliyorum.'
    );
  }
  if (lowered.some((e) => e.includes('kırgın') || e.includes('öfke') || e.includes('utanç'))) {
    tailored.push(
      'O gün yaşananların sorumluluğu küçücük bir çocuğun omuzlarında değildi. Hissettiğim öfke ve kırgınlık haklıydı; artık bu yükü taşımak zorunda değilim.'
    );
  }
  if (lowered.some((e) => e.includes('özlem') || e.includes('sıcak') || e.includes('huzur'))) {
    tailored.push(
      'O günkü sıcaklık ve özlem hâlâ içimde yaşayan canlı bir kaynak; geçmişi kaybetmedim, onun özünü bugüne taşıyorum.'
    );
  }

  const defaults = [
    'O gün çok küçüktüm ve bunu tek başıma anlamlandıramazdım; bugün yetişkinim ve güvendeyim.',
    'O anki korku veya eksiklik benim suçum değildi; elimden geleni yapan bir çocuktum.',
    'O sahne geçmişte kaldı — bugün kendi sınırlarımı koyabiliyor ve kendimi koruyabiliyorum.',
  ];

  return Array.from(new Set([...tailored, ...defaults])).slice(0, 4);
}

function tokenizeTurkish(text: string): Set<string> {
  const stop = new Set([
    've', 'veya', 'ile', 'bir', 'bu', 'şu', 'o', 'ama', 'fakat', 'gibi',
    'için', 'çok', 'daha', 'var', 'yok', 'ben', 'sen', 'bana', 'beni',
    'orada', 'burada', 'zaman', 'sonra', 'önce', 'kadar', 'olarak', 'gün',
  ]);
  const words = text
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-zçğıöşü0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w))
    .map((w) => w.slice(0, 5)); // lightweight Turkish stem prefix
  return new Set(words);
}

/**
 * Automatically finds resonant past memories in the user's local archive
 * based on shared body zones, emotions, rooms, lighting, and word stems.
 */
export function findResonantMemories(
  draft: {
    id?: string;
    rawFragment: string;
    bodySensations?: BodySensationEntry[];
    emotions?: string[];
    roomId?: string;
    lighting: LightingMood;
    agePeriod: AgePeriod;
  },
  archive: MemoryEntry[]
): ResonantMatch[] {
  const draftTokens = tokenizeTurkish(draft.rawFragment);
  const draftZones = new Set((draft.bodySensations ?? []).map((b) => b.zone));
  const draftEmos = new Set(draft.emotions ?? []);

  const matches: ResonantMatch[] = [];

  for (const mem of archive) {
    if (draft.id && mem.id === draft.id) continue;
    let score = 0;
    const reasons: string[] = [];

    if (draft.roomId && mem.roomId && draft.roomId === mem.roomId) {
      score += 4;
      reasons.push('Aynı oda / mekan');
    }

    const memZones = new Set(
      mem.bodySensations && mem.bodySensations.length > 0
        ? mem.bodySensations.map((b) => b.zone)
        : mem.bodyZone
          ? [mem.bodyZone]
          : []
    );
    const sharedZones = Array.from(draftZones).filter((z) => memZones.has(z));
    if (sharedZones.length > 0) {
      score += sharedZones.length * 3;
      reasons.push(`Ortak beden izi: ${BODY_ZONE_LABELS[sharedZones[0]]}`);
    }

    const memEmos = mem.emotions && mem.emotions.length > 0 ? mem.emotions : [mem.initialEmotion];
    const sharedEmos = memEmos.filter((e) => draftEmos.has(e));
    if (sharedEmos.length > 0) {
      score += sharedEmos.length * 2;
      reasons.push(`Ortak duygu: ${sharedEmos[0]}`);
    }

    if (draft.lighting === mem.lighting && draft.agePeriod === mem.agePeriod) {
      score += 2;
      reasons.push(`${AGE_PERIOD_LABELS[mem.agePeriod].short} · ${LIGHTING_LABELS[mem.lighting]}`);
    }

    const memTokens = tokenizeTurkish(`${mem.title} ${mem.rawFragment}`);
    let wordOverlap = 0;
    draftTokens.forEach((tok) => {
      if (memTokens.has(tok)) wordOverlap += 1;
    });
    if (wordOverlap >= 2) {
      score += Math.min(4, wordOverlap * 1.5);
      reasons.push('Benzer imgeler');
    }

    if (score >= 3 && reasons.length > 0) {
      matches.push({ memory: mem, score, reasons: reasons.slice(0, 2) });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 2);
}

/**
 * Generates a grounded, compassionate, completely local Jungian & somatic closing synthesis
 * immediately after saving a memory entry.
 */
export function buildPersonalHealingSynthesis(
  entry: MemoryEntry,
  archiveCount: number
): HealingSynthesis {
  const drop = entry.intensityBefore - entry.intensityAfter;

  let headline = 'Yeni bir bilinçdışı kırıntı güvenle kayıt altına alındı';
  if (drop >= 3) {
    headline = `Duygusal ağırlık ${drop} puan hafifledi (${entry.intensityBefore} → ${entry.intensityAfter})`;
  } else if (entry.bilateralCompleted || entry.releasedLoad) {
    headline = 'Anı bugünün güvenli çerçevesiyle bütünleştirildi';
  }

  let somaticReflection =
    'Bu oturumda zihninden geçen ham izi yargılamadan, bugünkü yetişkin farkındalığınla kayda geçirdin.';
  if (entry.bodySensations && entry.bodySensations.length > 0) {
    const parts = entry.bodySensations.map((b) =>
      b.sensations.length > 0
        ? `${BODY_ZONE_LABELS[b.zone]} (${b.sensations.join(', ').toLowerCase()})`
        : BODY_ZONE_LABELS[b.zone]
    );
    somaticReflection = `Bedeninde ${parts.join(' ve ')} bölgesinde tutulan izi görünür kıldın.${
      entry.bilateralCompleted
        ? ' 35 saniyelik çift yönlü stereo işleme bu somatik gerilimin yumuşamasına destek oldu.'
        : ''
    }`;
  }

  const emotionalShiftNote =
    drop > 0
      ? `Başlangıçtaki "${entry.initialEmotion}" yoğunluğu ${entry.intensityBefore}/10 seviyesinden ${entry.intensityAfter}/10 seviyesine indi. Bu değişim, beynin eski duygu izini bugünün güveniyle yeniden çerçevelemeye başladığını gösterir.`
      : `Başlangıç yoğunluğu (${entry.intensityBefore}/10) sabit kalsa bile anıyı kelimelere dökmek (Pennebaker etkisi) ve sahte anıdan ayırıp dürüstçe etiketlemek bütünleşmenin en önemli ilk adımıdır.`;

  const nextCadenceAdvice =
    archiveCount <= 1
      ? 'Önerilen ritim: Beyin yeni açılan izleri önümüzdeki 24–48 saat uykuda sessizce işler. Yarın ya da öbür gün aklına yeni bir kırıntı düşerse Arşivden bu kaydın altına devam notu ekle.'
      : 'Önerilen ritim: Günde en fazla 1 derin oturum (5–10 dk), haftada 3–4 gün yeterlidir. Zorlamadan ilerlemek en kalıcı şifayı getirir.';

  return {
    headline,
    somaticReflection,
    emotionalShiftNote,
    nextCadenceAdvice,
  };
}
