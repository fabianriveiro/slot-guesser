// tools/generate_slot_data.mjs
// Ejecutar con: node tools/generate_slot_data.mjs
// Lee public/covers y genera src/slot_data.json + src/slot_data.ts
// Además valida duplicados y archivos sin prefijo

import fs from 'fs';
import path from 'path';

// === Config ===
const COVERS_DIR = path.resolve('public', 'covers');
const OUT_JSON = path.resolve('src', 'slot_data.json');
const OUT_TS = path.resolve('src', 'slot_data.ts');
const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

// Mapeo prefijos → nombres bonitos de proveedores
const PROVIDER_MAP = {
  nolimit: 'NoLimit City',
  pragmatic: 'Pragmatic Play',
  hacksaw: 'Hacksaw Gaming',
  belatra: 'Belatra',
  blueprint: 'Blueprint Gaming',
  relax: 'Relax Gaming',
  redtiger: 'Red Tiger',
  elk: 'ELK Studios',
  push: 'Push Gaming',
  playngo: 'Play’n GO',
  quickspin: 'Quickspin',
};

// === Helpers ===
function toSlug(s) {
  return s
    .toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

function titleFromFilename(name) {
  const idx = name.indexOf('_');
  if (idx === -1) {
    return { providerKey: null, providerName: null, title: name, noPrefix: true };
  }
  const providerKey = name.slice(0, idx).trim();
  const title = name.slice(idx + 1).trim();
  const providerName = PROVIDER_MAP[providerKey.toLowerCase()] ?? providerKey;
  return { providerKey, providerName, title, noPrefix: false };
}

function readCovers() {
  if (!fs.existsSync(COVERS_DIR)) {
    console.error(`❌ No existe la carpeta: ${COVERS_DIR}`);
    process.exit(1);
  }
  const files = fs.readdirSync(COVERS_DIR, { withFileTypes: true })
    .filter(d => d.isFile())
    .map(d => d.name);

  const items = [];
  const warnings = { noPrefix: [], dupIds: [], dupTitles: [] };
  const seenIds = new Map();
  const seenTitles = new Map();

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) continue;

    const base = path.basename(file, ext);
    const { providerKey, providerName, title, noPrefix } = titleFromFilename(base);
    const id = (providerKey ? `${providerKey}-` : '') + toSlug(title || base);
    const imageUrl = `/covers/${file}`;

    // warnings
    if (noPrefix) warnings.noPrefix.push(file);
    if (seenIds.has(id)) warnings.dupIds.push([id, file, seenIds.get(id)]);
    else seenIds.set(id, file);

    const normTitle = title.toLowerCase();
    if (seenTitles.has(normTitle)) warnings.dupTitles.push([title, file, seenTitles.get(normTitle)]);
    else seenTitles.set(normTitle, file);

    items.push({ id, title: title || base, provider: providerName || 'Unknown', imageUrl });
  }
  items.sort((a, b) => a.title.localeCompare(b.title));
  return { items, warnings };
}

function ensureDirFor(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeJSON(items) {
  ensureDirFor(OUT_JSON);
  fs.writeFileSync(OUT_JSON, JSON.stringify(items, null, 2), 'utf8');
  console.log(`✅ Generado ${OUT_JSON} (${items.length} items)`);
}

function writeTS(items) {
  ensureDirFor(OUT_TS);
  const ts = `// Auto-generado por tools/generate_slot_data.mjs
export interface SlotItem {
  id: string;
  title: string;
  provider: string;
  imageUrl: string;
}

export const SLOT_DATA: SlotItem[] = ${JSON.stringify(items, null, 2)} as const;
`;
  fs.writeFileSync(OUT_TS, ts, 'utf8');
  console.log(`✅ Generado ${OUT_TS} (${items.length} items)`);
}

// === Run ===
const { items, warnings } = readCovers();
writeJSON(items);
writeTS(items);

// Mostrar validaciones
if (warnings.noPrefix.length) {
  console.warn(`⚠️ Archivos sin prefijo (se usó todo como título):`);
  warnings.noPrefix.forEach(f => console.warn('   -', f));
}
if (warnings.dupIds.length) {
  console.warn(`⚠️ IDs duplicados:`);
  warnings.dupIds.forEach(([id, f1, f2]) => console.warn(`   - ${id}: ${f1} y ${f2}`));
}
if (warnings.dupTitles.length) {
  console.warn(`⚠️ Títulos duplicados:`);
  warnings.dupTitles.forEach(([title, f1, f2]) => console.warn(`   - ${title}: ${f1} y ${f2}`));
}

console.log('🎉 Listo.');
