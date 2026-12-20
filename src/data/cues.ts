import {
  AgePeriod,
  EpistemicStatus,
  LightingMood,
  MemoryRoom,
  PerspectiveMode,
  SenseCategory,
  SensoryCue,
} from '../types';

export const AGE_PERIOD_LABELS: Record<AgePeriod, { label: string; short: string; order: number }> = {
  age_2_4: { label: '2–4 Yaş (Erken Kırıntılar)', short: '2–4 Yaş', order: 1 },
  age_4_7: { label: '4–7 Yaş (Okul Öncesi)', short: '4–7 Yaş', order: 2 },
  age_7_12: { label: '7–12 Yaş (İlkokul)', short: '7–12 Yaş', order: 3 },
  teen: { label: '12–18 Yaş (Ergenlik)', short: 'Ergenlik', order: 4 },
  adult: { label: 'Yetişkinlik', short: 'Yetişkinlik', order: 5 },
  unsure: { label: 'Yaştan Emin Değilim', short: 'Belirsiz', order: 6 },
};

export const EPISTEMIC_META: Record<
  EpistemicStatus,
  { label: string; desc: string; tone: 'sage' | 'amber' | 'sky' | 'neutral' }
> = {
  sensory_fragment: {
    label: 'Ham Duyusal Kırıntı',
    desc: 'Henüz tam hikaye değil; ışık, koku, ses veya beden hissi parçası.',
    tone: 'amber',
  },
  clear_memory: {
    label: 'Berrak Kişisel Anı',
    desc: 'Kendim doğrudan yaşadığımı net hissettiğim sahne.',
    tone: 'sage',
  },
  verified_external: {
    label: 'Fotoğraf / Aileyle Doğrulandı',
    desc: 'Dış bir kanıt, fotoğraf veya yakınımın anlatımıyla teyit edildi.',
    tone: 'sky',
  },
  possibly_told: {
    label: 'Sonradan Anlatılmış Olabilir',
    desc: 'Kendi ham anım mı yoksa duyduğum bir hikaye mi emin değilim.',
    tone: 'neutral',
  },
};

export const PERSPECTIVE_META: Record<PerspectiveMode, { label: string; hint: string }> = {
  child_85cm: {
    label: 'Çocuk boyundan (85 cm)',
    hint: 'Göz hizası kapı kolu ve masa kenarı seviyesinde — en güçlü erken anı kapısı.',
  },
  inside: {
    label: 'Kendi gözlerimden',
    hint: 'O anın tam içindeymiş gibi, ellerine ve önüne bakarak.',
  },
  doorway: {
    label: 'Odanın eşiğinden',
    hint: 'Kapı aralığından içeriye sakin bir gözlemci gibi bakarak.',
  },
  observer: {
    label: 'Dışarıdan güvenli mesafe',
    hint: 'Ağır hissediyorsan sahneye uzaktan, film izler gibi bak.',
  },
};

export const LIGHTING_LABELS: Record<LightingMood, string> = {
  morning_sun: 'Sabah güneşi',
  afternoon_warm: 'İkindi sarısı',
  dusk_amber: 'Akşam alacası',
  rainy_grey: 'Yağmurlu gri',
  dim_lamp: 'Loş oda lambası',
  night_shadow: 'Gece ve koridor ışığı',
};

export const SENSE_CATEGORY_LABELS: Record<SenseCategory, string> = {
  home_light: 'Ev & Işık',
  smell_taste: 'Koku & Tat',
  sound_era: 'Ses & Dönem',
  touch_body: 'Dokunma & Beden',
  childhood: 'Çocukluk Dünyası',
};

export const EMOTION_CHIPS = [
  'Özlem',
  'Yalnızlık',
  'Merak',
  'Korku / Tedirginlik',
  'Huzur',
  'Kırgınlık',
  'Şaşkınlık',
  'Güvende hissetme',
  'Öfke',
  'Sıcaklık',
];

export const SENSORY_TAG_CHIPS = [
  'Koku',
  'Işık / Gölge',
  'Zemin / Halı',
  'Birinin sesi',
  'Müzik / Radyo',
  'Yağmur / Hava',
  'Kıyafet dokusu',
  'Mutfak / Yemek',
  'Beden hissi',
  'Sessizlik',
];

export const MISMATCH_PROMPTS = [
  'O gün çok küçüktüm ve bunu tek başıma anlamlandıramazdım; bugün yetişkinim ve güvendeyim.',
  'O anki korku veya eksiklik benim suçum değildi; elimden geleni yapan bir çocuktum.',
  'O sahne geçmişte kaldı — bugün kendi sınırlarımı koyabiliyor ve kendimi koruyabiliyorum.',
  'O zorluğun yanında bugün hâlâ taşıdığım güzel bir hassasiyet ve güç filizlendi.',
];

export const DEEPENER_PROMPTS = [
  'Sahneyi 10 saniye geriye sar: O andan hemen önce odada veya dışarıda ne oluyordu?',
  'Bakışlarını yere veya tavana çevir: Gözüne çarpan en küçük nesne, desen ya da renk ne?',
  'Ortamda arkadan gelen en kısık ses ne? (Bir musluk, sokak, televizyon, nefes...)',
  'Eğer oraya bugünkü halinle görünmez olarak girsen, ilk neyi fark ederdin?',
];

export const STARTER_ROOMS: MemoryRoom[] = [
  { id: 'room-hall', placeName: 'Çocukluk Evi', floorName: 'Zemin Kat', name: 'Giriş & Koridor', icon: 'door', kind: 'room', tint: 'sage', coordSpace: 'px', x: 200, y: 24, w: 180, h: 100, note: 'Kapı sesi, ayakkabılık, koridor ışığı' },
  { id: 'room-living', placeName: 'Çocukluk Evi', floorName: 'Zemin Kat', name: 'Oturma Odası', icon: 'sofa', kind: 'room', tint: 'neutral', coordSpace: 'px', x: 32, y: 146, w: 240, h: 148, note: 'Halı deseni, televizyon, pencere önü' },
  { id: 'room-kitchen', placeName: 'Çocukluk Evi', floorName: 'Zemin Kat', name: 'Mutfak', icon: 'cup', kind: 'room', tint: 'amber', coordSpace: 'px', x: 296, y: 146, w: 240, h: 132, note: 'Muşamba masa, çaydanlık, yemek kokusu' },
  { id: 'room-bedroom', placeName: 'Çocukluk Evi', floorName: 'Zemin Kat', name: 'Yatak Odası', icon: 'bed', kind: 'room', tint: 'neutral', coordSpace: 'px', x: 32, y: 316, w: 240, h: 112, note: 'Gece tavan gölgeleri, battaniye, perde' },
  { id: 'room-balcony', placeName: 'Çocukluk Evi', floorName: 'Zemin Kat', name: 'Balkon / Pencere', icon: 'sun', kind: 'window', tint: 'sky', coordSpace: 'px', x: 296, y: 300, w: 240, h: 128, note: 'Sokak sesleri, rüzgar, yağmur' },
];

export const SENSORY_CUES: SensoryCue[] = [
  // Ev & Işık
  {
    id: 'c1',
    label: 'Koridordan sızan ışık',
    category: 'home_light',
    prompt: 'Yarı aralık bir kapıdan içeri vuran sarı ışık şeridi... Zihninde ilk hangi oda canlandı?',
    suggestedSound: 'rain',
  },
  {
    id: 'c2',
    label: 'Gece tavandaki gölgeler',
    category: 'home_light',
    prompt: 'Sırtüstü yatarken tavanda hareket eden sokak lambası veya ağaç gölgeleri...',
    suggestedSound: 'summer',
  },
  {
    id: 'c3',
    label: 'Pencere camındaki buğu',
    category: 'home_light',
    prompt: 'Soğuk bir günde cama parmakla çizilen şekiller ve dışarıya bakış...',
    suggestedSound: 'rain',
  },
  {
    id: 'c4',
    label: 'Eski halının deseni',
    category: 'home_light',
    prompt: 'Çocuk boyundan halının desenlerini yol gibi takip ettiğin bir öğleden sonra...',
    suggestedSound: 'hearth',
  },
  {
    id: 'c5',
    label: 'Perdenin arkasına saklanmak',
    category: 'home_light',
    prompt: 'Tül perdenin arkasından süzülen gün ışığı ve kendi gizli alanın...',
    suggestedSound: 'breeze',
  },
  {
    id: 'c6',
    label: 'Apartman merdiven boşluğu',
    category: 'home_light',
    prompt: 'Yankılanan ayak sesleri, tırabzanın soğukluğu veya otomatik merdiven ışığı...',
    suggestedSound: 'none',
  },
  {
    id: 'c7',
    label: 'Kapı gıcırtısı ve anahtar sesi',
    category: 'home_light',
    prompt: 'Akşam eve birinin dönüşünü haber veren kilit veya kapı sesi...',
    suggestedSound: 'hearth',
  },
  {
    id: 'c8',
    label: 'İkindi güneşinin duvara vuruşu',
    category: 'home_light',
    prompt: 'Sessiz bir evde güneşin duvar boyunca ağır ağır kaydığı saatler...',
    suggestedSound: 'breeze',
  },

  // Koku & Tat (Proust Etkisi)
  {
    id: 'c9',
    label: 'Mandalina kabuğu kokusu',
    category: 'smell_taste',
    prompt: 'Kış akşamı soyulan mandalinanın keskin, sıcak kokusu seni hangi odaya götürüyor?',
    smellTask: 'Yakınında turunçgil veya kabuk varsa gözlerini kapatıp 3 saniye kokla.',
    suggestedSound: 'hearth',
  },
  {
    id: 'c10',
    label: 'Yağmur sonrası ıslak toprak',
    category: 'smell_taste',
    prompt: 'Yaz yağmurunun hemen ardından pencereden içeri dolan serin toprak kokusu...',
    suggestedSound: 'rain',
  },
  {
    id: 'c11',
    label: 'Kalıp sabun ve ılık su',
    category: 'smell_taste',
    prompt: 'Banyo sonrası temiz havlu, buhar ve tanıdık bir sabun kokusu...',
    smellTask: 'Eline bir sabun alıp kokusunu içine çekerek aklına düşen ilk mekana bak.',
    suggestedSound: 'none',
  },
  {
    id: 'c12',
    label: 'Çaydanlık buharı ve sabah kahvaltısı',
    category: 'smell_taste',
    prompt: 'Mutfaktan gelen kaynayan su sesi, ekmek ve çay kokusu...',
    smellTask: 'Bir fincan çay veya kahve kokusunu gözlerin kapalı 3 saniye hisset.',
    suggestedSound: 'none',
  },
  {
    id: 'c13',
    label: 'Kolonya serinliği',
    category: 'smell_taste',
    prompt: 'Avucuna dökülen limon kolonyasının keskin ferahlığı — bayram sabahı ya da yolculuk?',
    smellTask: 'Varsa bir damla kolonya koklayıp gelen ilk yüzü veya odayı yakala.',
    suggestedSound: 'breeze',
  },
  {
    id: 'c14',
    label: 'Kurşun kalem talaşı ve yeni silgi',
    category: 'smell_taste',
    prompt: 'Kalemtıraşla açılan ahşap kalem ve yeni defter sayfalarının kokusu...',
    suggestedSound: 'none',
  },
  {
    id: 'c15',
    label: 'Soba üstünde ekmek veya kestane',
    category: 'smell_taste',
    prompt: 'Kızaran kokunun bütün odayı sardığı soğuk bir akşam...',
    suggestedSound: 'hearth',
  },

  // Ses & Dönem
  {
    id: 'c16',
    label: 'Pencereye vuran yağmur',
    category: 'sound_era',
    prompt: 'Dışarıda yağmur yağarken içeride olmanın verdiği his... O gün yanında kim vardı?',
    suggestedSound: 'rain',
  },
  {
    id: 'c17',
    label: 'Yaz akşamı cırcır böcekleri',
    category: 'sound_era',
    prompt: 'Açık pencereden gelen yaz gecesi sesleri ve ılık esinti...',
    suggestedSound: 'summer',
  },
  {
    id: 'c18',
    label: 'Yan odadan gelen kısık konuşmalar',
    category: 'sound_era',
    prompt: 'Sen uyuyormuş gibi yaparken büyüklerin yan odadan gelen boğuk sesleri ve çay kaşığı şıngırtısı...',
    suggestedSound: 'hearth',
  },
  {
    id: 'c19',
    label: 'Eski ev telefonunun çalması',
    category: 'sound_era',
    prompt: 'Evde aniden çalan telefon sesi ve koridora doğru koşuş...',
    suggestedSound: 'none',
  },
  {
    id: 'c20',
    label: 'Uzaktan geçen tren veya araba sesi',
    category: 'sound_era',
    prompt: 'Gece sessizliğinde çok uzaktan duyulan bir motor veya kornanın bıraktığı duygu...',
    suggestedSound: 'summer',
  },
  {
    id: 'c21',
    label: 'Buzdolabının gece uğultusu',
    category: 'sound_era',
    prompt: 'Herkes uyurken su içmek için kalktığın loş mutfak...',
    suggestedSound: 'none',
  },

  // Dokunma & Beden
  {
    id: 'c22',
    label: 'Ağır yün battaniye',
    category: 'touch_body',
    prompt: 'Üstüne örtülen kalın battaniyenin ağırlığı ve çene hizasında bıraktığı sıcaklık...',
    suggestedSound: 'hearth',
  },
  {
    id: 'c23',
    label: 'Çıplak ayakla soğuk zemin',
    category: 'touch_body',
    prompt: 'Sabah yataktan ilk inerken ayak tabanındaki serinlik...',
    suggestedSound: 'breeze',
  },
  {
    id: 'c24',
    label: 'Muşamba masa örtüsü',
    category: 'touch_body',
    prompt: 'Kollarının değdiği serin desenli masa örtüsü ve masanın kenar yüksekliği...',
    suggestedSound: 'none',
  },
  {
    id: 'c25',
    label: 'Arka koltukta gece yolculuğu',
    category: 'touch_body',
    prompt: 'Arabanın arka koltuğunda başını cama veya birinin dizine yaslayıp ışıkları izlemek...',
    suggestedSound: 'rain',
  },
  {
    id: 'c26',
    label: 'Avuçtan akan ince kum veya su',
    category: 'touch_body',
    prompt: 'Parmaklarının arasından kayıp giden kum, çakıl taşı ya da bahçe hortumunun serin suyu...',
    suggestedSound: 'summer',
  },

  // Çocukluk Dünyası
  {
    id: 'c27',
    label: 'Salıncakta en tepeye çıkmak',
    category: 'childhood',
    prompt: 'Yukarı çıktığın o yarım saniyelik havada asılı kalma ve mide boşluğu hissi...',
    suggestedSound: 'breeze',
  },
  {
    id: 'c28',
    label: 'Saklambaçta nefesini tutmak',
    category: 'childhood',
    prompt: 'Saklandığın dar yerde kalp atışını dinlerken adım seslerinin yaklaşması...',
    suggestedSound: 'none',
  },
  {
    id: 'c29',
    label: 'Bayram sabahı yeni ayakkabı',
    category: 'childhood',
    prompt: 'Gece yatağın ucuna konan kıyafetler ve sabahın erken heyecanı...',
    suggestedSound: 'breeze',
  },
  {
    id: 'c30',
    label: 'Sokakta hava kararırken eve çağrılmak',
    category: 'childhood',
    prompt: 'Balkondan adının seslenilmesi ve oyunun bitmek üzere olduğu o akşam serinliği...',
    suggestedSound: 'summer',
  },
];
