const fs = require('node:fs');
const path = require('node:path');

const OUT_DIR = path.join(__dirname, '..', 'public', 'assets', 'laptops');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MODELS = [
  { file: 'macbook-pro.svg', brand: 'APPLE', title: 'MacBook Pro 14 M4', tag: 'Liquid Retina XDR', bg1: '#0F172A', bg2: '#1E3A8A', accent: '#38BDF8', chassis: '#334155', body: '#1E293B' },
  { file: 'macbook-air.svg', brand: 'APPLE', title: 'MacBook Air 13 M3', tag: 'Ultra Thin 1.24kg', bg1: '#1E293B', bg2: '#0F766E', accent: '#5EEAD4', chassis: '#CBD5E1', body: '#94A3B8' },
  { file: 'rog-strix.svg', brand: 'ASUS ROG', title: 'ROG Strix G16', tag: 'RTX 4060 · 165Hz', bg1: '#111827', bg2: '#991B1B', accent: '#F43F5E', chassis: '#18181B', body: '#09090B', gaming: true },
  { file: 'dell-xps.svg', brand: 'DELL', title: 'XPS 13 9340 OLED', tag: 'InfinityEdge 3K', bg1: '#0C4A6E', bg2: '#0284C7', accent: '#7DD3FC', chassis: '#E2E8F0', body: '#CBD5E1' },
  { file: 'legion-5.svg', brand: 'LENOVO', title: 'Legion Slim 5', tag: 'Ryzen 7 · RTX 4060', bg1: '#0F172A', bg2: '#1E40AF', accent: '#60A5FA', chassis: '#334155', body: '#1E293B', gaming: true },
  { file: 'thinkpad-x1.svg', brand: 'LENOVO', title: 'ThinkPad X1 Carbon', tag: 'MIL-STD-810H · 1.09kg', bg1: '#18181B', bg2: '#27272A', accent: '#EF4444', chassis: '#18181B', body: '#09090B', trackpoint: true },
  { file: 'zenbook-14.svg', brand: 'ASUS', title: 'Zenbook 14 OLED', tag: '3K 120Hz · 75Wh', bg1: '#172554', bg2: '#0369A1', accent: '#38BDF8', chassis: '#475569', body: '#334155' },
  { file: 'hp-victus.svg', brand: 'HP VICTUS', title: 'Victus 16 RTX 4050', tag: '16.1" 144Hz Gaming', bg1: '#0F172A', bg2: '#0E7490', accent: '#22D3EE', chassis: '#334155', body: '#1E293B', gaming: true },
  { file: 'acer-nitro.svg', brand: 'ACER', title: 'Nitro V 15 RTX 3050', tag: 'DDR5 · 144Hz', bg1: '#111827', bg2: '#B91C1C', accent: '#FB7185', chassis: '#1F2937', body: '#111827', gaming: true },
  { file: 'dell-inspiron.svg', brand: 'DELL', title: 'Inspiron 15 3530', tag: 'Core i5 · 120Hz', bg1: '#1E3A8A', bg2: '#2563EB', accent: '#93C5FD', chassis: '#CBD5E1', body: '#94A3B8' },
  { file: 'hp-pavilion.svg', brand: 'HP', title: 'Pavilion 15 Metal', tag: 'Audio by B&O', bg1: '#1E293B', bg2: '#0284C7', accent: '#38BDF8', chassis: '#E2E8F0', body: '#CBD5E1' },
  { file: 'msi-creator.svg', brand: 'MSI', title: 'Creator Z16 Studio', tag: '100% DCI-P3 Touch', bg1: '#1E293B', bg2: '#B45309', accent: '#FBBF24', chassis: '#64748B', body: '#475569' },
  { file: 'asus-proart.svg', brand: 'ASUS PROART', title: 'ProArt P16 4K OLED', tag: 'RTX 4070 · DialPad', bg1: '#09090B', bg2: '#1D4ED8', accent: '#F59E0B', chassis: '#27272A', body: '#18181B' },
  { file: 'msi-modern.svg', brand: 'MSI', title: 'Modern 14 C13M', tag: '1.4kg · 180° Hinge', bg1: '#1E293B', bg2: '#334155', accent: '#38BDF8', chassis: '#475569', body: '#334155' },
  { file: 'acer-swift.svg', brand: 'ACER', title: 'Swift Go 14 OLED', tag: '2.8K OLED · Ultra 5', bg1: '#064E3B', bg2: '#0D9488', accent: '#5EEAD4', chassis: '#CBD5E1', body: '#94A3B8' },
  { file: 'dell-precision.svg', brand: 'DELL', title: 'Precision 5680', tag: 'RTX 2000 Ada · ISV', bg1: '#0F172A', bg2: '#334155', accent: '#38BDF8', chassis: '#64748B', body: '#475569' },
];

for (const m of MODELS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420" width="640" height="420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F1F5F9"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </linearGradient>
    <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${m.bg1}"/>
      <stop offset="100%" stop-color="${m.bg2}"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="18" stdDeviation="14" flood-color="#0F172A" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect width="640" height="420" rx="16" fill="url(#bg)"/>
  <circle cx="540" cy="80" r="110" fill="${m.accent}" opacity="0.10"/>
  <circle cx="100" cy="340" r="95" fill="${m.bg2}" opacity="0.08"/>

  <g filter="url(#shadow)">
    <!-- Screen lid -->
    <rect x="115" y="54" width="410" height="248" rx="14" fill="${m.body}" stroke="${m.chassis}" stroke-width="4"/>
    <!-- Inner display -->
    <rect x="129" y="68" width="382" height="220" rx="6" fill="url(#screen)"/>
    <!-- Camera dot -->
    <circle cx="320" cy="61" r="2.5" fill="#64748B"/>
    <!-- Wallpaper abstract geometric accents -->
    <path d="M129 225 Q240 165 340 205 T511 175 L511 288 L129 288 Z" fill="${m.accent}" opacity="0.22"/>
    <path d="M129 250 Q270 210 390 245 T511 215 L511 288 L129 288 Z" fill="#FFFFFF" opacity="0.09"/>
    ${m.gaming ? `<polygon points="435,95 488,95 462,140" fill="${m.accent}" opacity="0.35"/>` : ''}
    <!-- Screen Typography -->
    <rect x="150" y="90" width="96" height="22" rx="11" fill="rgba(255,255,255,0.16)"/>
    <text x="198" y="105" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF" letter-spacing="1.2">${m.brand}</text>
    <text x="150" y="160" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF">${m.title}</text>
    <text x="150" y="188" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="500" fill="#E2E8F0">${m.tag}</text>
    <!-- Fake UI bar at bottom of screen -->
    <rect x="220" y="266" width="200" height="10" rx="5" fill="rgba(255,255,255,0.22)"/>
    <!-- Laptop Base -->
    <path d="M74 306 L566 306 L546 334 C542 340 534 343 526 343 L114 343 C106 343 98 340 94 334 Z" fill="${m.chassis}"/>
    <rect x="74" y="302" width="492" height="8" rx="3" fill="${m.body}"/>
    <!-- Keyboard deck / notch -->
    <rect x="268" y="304" width="104" height="5" rx="2.5" fill="#94A3B8"/>
    <rect x="250" y="318" width="140" height="14" rx="4" fill="rgba(15,23,42,0.14)"/>
    ${m.trackpoint ? '<circle cx="320" cy="313" r="4" fill="#EF4444"/>' : ''}
  </g>
</svg>`;
  fs.writeFileSync(path.join(OUT_DIR, m.file), svg, 'utf8');
}
console.log(`Generated ${MODELS.length} laptop SVG assets in ${OUT_DIR}`);
