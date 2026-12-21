// ═══════════════════════════════════════════════════════════════════
// ZEFYRIO — Escáner automático de textos en español sin traducir
//
// Recorre todos los componentes de usuario (.tsx) y detecta:
//   1. Componentes con texto visible que aún no usan `useTranslation()`.
//   2. Cadenas JSX visibles con palabras/tildes españolas fuera de t()/tr().
//
// Uso: node scripts/i18n-audit.mjs
// ═══════════════════════════════════════════════════════════════════
import fs from 'fs';
import path from 'path';

const IGNORE_FILES = new Set([
  'AdminDashboard.tsx', // panel interno solo del fundador
  'VisitTracker.tsx',   // tracker invisible sin interfaz
  'ThemeProvider.tsx',
  'PwaRegistry.tsx',
  'DroneIcon.tsx',
  'Toaster.tsx', // Displays messages already translated by each caller; no own text.
  'Segmented.tsx',
  'Sheet.tsx',
  'Form.tsx',
  'SummaryCard.tsx',
  'LogMaps.tsx',
]);

// Words/patterns that strongly indicate user-facing Spanish text in JSX
const SPANISH_JSX_RE =
  /[áéíóúñÁÉÍÓÚÑ¡¿]|\b(Viento|Lluvia|Visibilidad|Temperatura|Condiciones|Espacio|Aeropuerto|Batería|Vuelo|Vuelos|Guardar|Cancelar|Eliminar|Editar|Buscar|Sin dato|Sin datos|Precaución|No volar|Apto|Próximo|Ráfagas|Nubes|Satélites|Licencia|Documentos|Configuración|Bitácora|Pasaporte|Cotización)\b/;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const files = [
  ...walk(path.join(process.cwd(), 'src', 'components')),
  path.join(process.cwd(), 'src', 'app', 'page.tsx'),
  path.join(process.cwd(), 'src', 'app', 'login', 'page.tsx'),
];

const missingHook = [];
const jsxLeaks = [];

for (const file of files) {
  const base = path.basename(file);
  if (IGNORE_FILES.has(base)) continue;
  const rel = path.relative(process.cwd(), file);
  if (rel.replace(/\\/g, '/').startsWith('src/components/admin/')) continue;
  const src = fs.readFileSync(file, 'utf8');
  const hasHook = src.includes('useTranslation');

  if (!hasHook) {
    missingHook.push(rel);
  }

  // Scan JSX text nodes between > and < that aren't wrapped in tr( / t( / localizeText(
  const lines = src.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
    // Skip lines that are clearly using tr( / t( / localizeText(
    if (/\b(tr|t|localizeText)\s*\(/.test(trimmed)) continue;
    // Look for JSX text content >text< or label="..." / title="..." / placeholder="..."
    const jsxTexts = [...trimmed.matchAll(/>([^<>{}]+)</g)].map((m) => m[1].trim()).filter(Boolean);
    const attrTexts = [...trimmed.matchAll(/\b(?:label|title|subtitle|placeholder|footer)="([^"]+)"/g)].map((m) => m[1].trim());
    for (const txt of [...jsxTexts, ...attrTexts]) {
      if (SPANISH_JSX_RE.test(txt)) {
        jsxLeaks.push({ rel, line: i + 1, txt: txt.slice(0, 70) });
      }
    }
  }
}

console.log(`Components without useTranslation: ${missingHook.length}`);
missingHook.forEach((f) => console.log('  [NO HOOK]', f));

const verbose = process.argv.includes('--verbose');
console.log(`\nUntranslated JSX/attr Spanish strings: ${jsxLeaks.length}`);
const byFile = new Map();
for (const l of jsxLeaks) {
  byFile.set(l.rel, (byFile.get(l.rel) ?? 0) + 1);
}
[...byFile.entries()]
  .sort((a, b) => b[1] - a[1])
  .forEach(([f, n]) => console.log(`  ${String(n).padStart(3)}  ${f}`));

if (verbose) {
  console.log('\n--- Details ---');
  for (const l of jsxLeaks) {
    console.log(`${l.rel}:${l.line} -> ${l.txt}`);
  }
}

process.exit(missingHook.length === 0 && jsxLeaks.length === 0 ? 0 : 1);
