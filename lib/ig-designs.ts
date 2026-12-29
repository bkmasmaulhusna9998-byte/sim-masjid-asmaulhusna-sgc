export type IgDesignLayout = 'classic-arch' | 'split-gold' | 'editorial-card' | 'minimal-pill' | 'royal-frame';

export type IgDailyDesign = {
  day: number;
  name: string;
  bgStart: string;
  bgEnd: string;
  surface: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  border: string;
  layout: IgDesignLayout;
  quote: string;
};

const PALETTES: readonly Omit<IgDailyDesign, 'day' | 'quote'>[] = [
  { name: 'Zamrud Klasik', bgStart: '#0E2618', bgEnd: '#1C432A', surface: 'rgba(255,255,255,0.08)', textPrimary: '#FAF5EB', textMuted: '#D6CEBC', accent: '#E8D29B', accentText: '#0E2618', border: 'rgba(232,210,155,0.45)', layout: 'classic-arch' },
  { name: 'Krem Gading Emas', bgStart: '#FAF5EB', bgEnd: '#EFE4CE', surface: '#FFFFFF', textPrimary: '#122E1D', textMuted: '#5C695F', accent: '#1C432A', accentText: '#F3E5BE', border: '#C3AB74', layout: 'editorial-card' },
  { name: 'Hutan Malam', bgStart: '#081810', bgEnd: '#173A26', surface: 'rgba(232,210,155,0.12)', textPrimary: '#FFFDF7', textMuted: '#C9C2B2', accent: '#C3AB74', accentText: '#081810', border: 'rgba(195,171,116,0.5)', layout: 'split-gold' },
  { name: 'Daun Zaitun', bgStart: '#1D3E29', bgEnd: '#356041', surface: 'rgba(255,255,255,0.1)', textPrimary: '#FAF5EB', textMuted: '#D9E5DC', accent: '#F2DEAA', accentText: '#142D1D', border: 'rgba(242,222,170,0.4)', layout: 'minimal-pill' },
  { name: 'Sampanye Hangat', bgStart: '#F5EAD5', bgEnd: '#E6D4AE', surface: '#FFFDF8', textPrimary: '#1A3423', textMuted: '#5F553E', accent: '#1C432A', accentText: '#FAF5EB', border: '#B3975C', layout: 'royal-frame' },
  { name: 'Teal Masjid', bgStart: '#0D2F2F', bgEnd: '#1B534A', surface: 'rgba(255,255,255,0.09)', textPrimary: '#F6FBF9', textMuted: '#C6DFDA', accent: '#E8D29B', accentText: '#0D2F2F', border: 'rgba(232,210,155,0.42)', layout: 'classic-arch' },
  { name: 'Putih Suci', bgStart: '#FFFFFF', bgEnd: '#F3ECE0', surface: '#FAF6EE', textPrimary: '#163522', textMuted: '#5B675E', accent: '#235234', accentText: '#F4E5BF', border: '#C9B382', layout: 'minimal-pill' },
  { name: 'Obsidian Emas', bgStart: '#0C1A12', bgEnd: '#1F3A28', surface: 'rgba(255,255,255,0.07)', textPrimary: '#FAF5EB', textMuted: '#CFC5B2', accent: '#D8BD7C', accentText: '#0C1A12', border: 'rgba(216,189,124,0.55)', layout: 'royal-frame' },
  { name: 'Hijau Sage Lembut', bgStart: '#EBF4EE', bgEnd: '#D4E6DA', surface: '#FFFFFF', textPrimary: '#143320', textMuted: '#4A6353', accent: '#1C432A', accentText: '#F0DFB3', border: '#A8C5B2', layout: 'editorial-card' },
  { name: 'Senja Madinah', bgStart: '#233526', bgEnd: '#4A4329', surface: 'rgba(255,255,255,0.1)', textPrimary: '#FDF8EE', textMuted: '#E0D5BE', accent: '#F0D594', accentText: '#1F2C20', border: 'rgba(240,213,148,0.45)', layout: 'split-gold' },
];

const QUOTES: readonly string[] = [
  'Sholat adalah tiang agama. Mari makmurkan shaf berjamaah.',
  'Sebaik-baik amalan adalah sholat tepat pada waktunya.',
  'Barangsiapa melangkah ke masjid, setiap langkah mengangkat derajat.',
  'Jadikan sholat dan sabar sebagai penolongmu setiap hari.',
  'Hati yang tenang berawal dari sujud yang khusyuk.',
  'Mari jaga sholat berjamaah di Masjid Asmaul Husna.',
  'Awali hari dengan Subuh berjamaah, penuhi hari dengan keberkahan.',
  'Sholat mencegah perbuatan keji dan mungkar.',
  'Jangan tunda sholat agar Allah tidak menunda pertolongan-Nya.',
  'Cahaya seorang mukmin tampak dari penjagaannya atas waktu sholat.',
  'Luangkan waktu sejenak untuk Rabb-mu di tengah kesibukan dunia.',
  'Masjid yang makmur melahirkan lingkungan warga yang berkah.',
  'Sesungguhnya bersama kesulitan selalu ada kemudahan.',
  'Bergegaslah menuju panggilan adzan dan ketenangan jiwa.',
  'Doa di antara adzan dan iqamah tidak akan tertolak.',
  'Perbanyak dzikir setelah sholat untuk ketentraman keluarga.',
  "Sholat adalah mi'rajnya orang-orang beriman.",
  'Sempurnakan wudhu, tenangkan langkah menuju rumah Allah.',
  'Rezeki yang berkah datang bersama ketaatan menjaga sholat.',
  'Saling mengingatkan waktu sholat adalah bentuk kasih sayang.',
  "Hiasilah rumah dengan bacaan Al-Qur'an dan sholat sunnah.",
  'Orang yang menunggu sholat tercatat terus dalam kebaikan.',
  'Syukuri nikmat hari ini dengan sujud terbaik kita.',
  'Jagalah sholat Ashar dan Subuh, niscaya surga menanti.',
  'Ketenangan bukan dicari di luar, tetapi ditemukan dalam sujud.',
  'Bangun kebersamaan warga dari shaf masjid yang rapat.',
  'Setiap adzan adalah undangan cinta dari Sang Pencipta.',
  'Istiqamah dalam sholat awal waktu membuka pintu kemudahan.',
  'Jadikan masjid pusat ibadah, ilmu, dan kepedulian sosial.',
  'Semoga setiap langkah kita ke masjid menjadi pemberat timbangan amal.',
];

export function getDailyIgDesign(dayNumber: number): IgDailyDesign {
  const safeDay = ((Math.max(1, Math.floor(dayNumber)) - 1) % 30) + 1;
  const base = PALETTES[(safeDay - 1) % PALETTES.length];
  const layouts: readonly IgDesignLayout[] = ['classic-arch', 'editorial-card', 'split-gold', 'minimal-pill', 'royal-frame'];
  const cycleShift = Math.floor((safeDay - 1) / 10);
  const layout = layouts[(layouts.indexOf(base.layout) + cycleShift) % layouts.length];
  const variantLabel = cycleShift === 0 ? base.name : cycleShift === 1 ? `${base.name} II` : `${base.name} III`;

  return {
    ...base,
    day: safeDay,
    name: variantLabel,
    layout,
    quote: QUOTES[safeDay - 1] ?? QUOTES[0],
  };
}

export function getAll30Designs(): IgDailyDesign[] {
  return Array.from({ length: 30 }, (_, idx) => getDailyIgDesign(idx + 1));
}
