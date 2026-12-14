// teams.js — two original clubs, their kits, their squads and their shapes.
// No real club names, badges or player likenesses.
export const TEAMS = [
  {
    id: 'falcons',
    nameAr: 'صقور الفيوم',
    nameEn: 'FAYOUM FALCONS',
    short: 'FAL',
    color: '#e0483f',
    dir: 1, // attacks +x
    formation: '4-3-3',
    kit: {
      shirt: 0xd8332f, shirt2: 0xffffff, shorts: 0xf2f2ee, socks: 0xd8332f,
      number: 0xffffff, trim: 0xf5d23a, stripes: true
    },
    gk: { shirt: 0x2fbf6a, shirt2: 0x1d7f47, shorts: 0x1d7f47, socks: 0x2fbf6a, number: 0xffffff, trim: 0xffffff },
    squad: [
      { n: 1, name: 'كريم سيد', role: 'GK', h: 1.89, skin: 0xb97b4e, hair: 0x120d09 },
      { n: 2, name: 'مصطفى فتحي', role: 'RB', h: 1.76, skin: 0xc98a5e, hair: 0x1a1310 },
      { n: 4, name: 'أحمد شوقي', role: 'CB', h: 1.88, skin: 0xa86b3f, hair: 0x0d0a07 },
      { n: 5, name: 'عمر حجازي', role: 'CB', h: 1.85, skin: 0xc98a5e, hair: 0x241812 },
      { n: 3, name: 'يوسف نبيل', role: 'LB', h: 1.74, skin: 0x8d5a34, hair: 0x120d09 },
      { n: 6, name: 'طارق منصور', role: 'CDM', h: 1.80, skin: 0xc98a5e, hair: 0x1a1310 },
      { n: 8, name: 'حسن الديب', role: 'CM', h: 1.78, skin: 0xb97b4e, hair: 0x0d0a07 },
      { n: 10, name: 'زياد رأفت', role: 'CM', h: 1.72, skin: 0xd79a6b, hair: 0x2b1d13 },
      { n: 7, name: 'مالك عادل', role: 'RW', h: 1.75, skin: 0xa86b3f, hair: 0x120d09 },
      { n: 9, name: 'سيف الفيومي', role: 'ST', h: 1.84, skin: 0xc98a5e, hair: 0x1a1310 },
      { n: 11, name: 'نور الشريف', role: 'LW', h: 1.71, skin: 0xd79a6b, hair: 0x3a2416 }
    ],
    shape: [
      [-48, 0], [-28, 22], [-33, 8], [-33, -8], [-28, -22],
      [-19, 0], [-11, 15], [-9, -15],
      [6, 25], [13, 0], [6, -25]
    ]
  },
  {
    id: 'lions',
    nameAr: 'أسود الوادي',
    nameEn: 'VALLEY LIONS',
    short: 'VLY',
    color: '#3f7fe0',
    dir: -1,
    formation: '4-4-2',
    kit: {
      shirt: 0x1b3a8f, shirt2: 0x66d0ff, shorts: 0x101a33, socks: 0x1b3a8f,
      number: 0xffffff, trim: 0x66d0ff, hoops: false
    },
    gk: { shirt: 0xf2c53a, shirt2: 0xd8a520, shorts: 0x8a6a12, socks: 0xf2c53a, number: 0x1a1a1a, trim: 0x1a1a1a },
    squad: [
      { n: 1, name: 'رامي سعد', role: 'GK', h: 1.91, skin: 0xb97b4e, hair: 0x120d09 },
      { n: 2, name: 'خالد عتمان', role: 'RB', h: 1.77, skin: 0xc98a5e, hair: 0x1a1310 },
      { n: 5, name: 'وليد صابر', role: 'CB', h: 1.90, skin: 0x8d5a34, hair: 0x0d0a07 },
      { n: 6, name: 'إبراهيم زكي', role: 'CB', h: 1.86, skin: 0xa86b3f, hair: 0x241812 },
      { n: 3, name: 'سامح جابر', role: 'LB', h: 1.73, skin: 0xd79a6b, hair: 0x2b1d13 },
      { n: 7, name: 'أيمن رشدي', role: 'RM', h: 1.74, skin: 0xc98a5e, hair: 0x120d09 },
      { n: 8, name: 'محمد الشامي', role: 'CM', h: 1.79, skin: 0xb97b4e, hair: 0x1a1310 },
      { n: 4, name: 'شادي عبد الله', role: 'CM', h: 1.81, skin: 0xc98a5e, hair: 0x0d0a07 },
      { n: 11, name: 'رامي قنديل', role: 'LM', h: 1.72, skin: 0xd79a6b, hair: 0x3a2416 },
      { n: 9, name: 'حسام الجمل', role: 'ST', h: 1.87, skin: 0xa86b3f, hair: 0x120d09 },
      { n: 10, name: 'عادل مبارك', role: 'ST', h: 1.80, skin: 0xc98a5e, hair: 0x1a1310 }
    ],
    shape: [
      [48, 0], [30, 22], [33, 8], [33, -8], [30, -22],
      [14, 24], [11, 8], [11, -8], [14, -24],
      [-6, 7], [-6, -7]
    ]
  }
];

export const OFFICIALS = {
  referee: { name: 'حكم المباراة', kit: { shirt: 0x16181c, shirt2: 0x2a2d34, shorts: 0x16181c, socks: 0x16181c, number: 0xf5d23a, trim: 0xf5d23a } },
  assistants: { kit: { shirt: 0x16181c, shirt2: 0x2a2d34, shorts: 0x16181c, socks: 0x16181c, number: 0xf5d23a, trim: 0xf5d23a } }
};
