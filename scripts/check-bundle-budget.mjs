import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve('dist/assets');

// Limites calibrados no build real pós code-splitting (Onda 0 — Vite 8 Rolldown):
// - vendor-three: ~181 kB gzip (limite 210 kB)
// - demais chunks JS (vendor-react ~66 kB, vendor-r3f ~54 kB, vendor-motion ~50 kB,
//   codex-sections ~21 kB, CodexSanctuary3D ~17 kB, index ~8 kB): limite 85 kB
// - JS total somado: ~397 kB gzip (limite 430 kB)
// - CSS total: ~8.5 kB gzip (limite 12 kB)
const BUDGETS = {
  maxVendorThreeGzipKb: 210,
  maxChunkGzipKb: 85,
  maxTotalJsGzipKb: 430,
  maxCssGzipKb: 12,
};

if (!fs.existsSync(DIST_ASSETS)) {
  console.error(`Diretório ${DIST_ASSETS} não encontrado. Execute "npm run build" primeiro.`);
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS).sort();
let totalJsGzip = 0;
let totalCssGzip = 0;
let hasError = false;

console.log('Verificando Bundle Budget em dist/assets/ (apenas .js e .css, ignorando *.map):');

for (const file of files) {
  if (file.endsWith('.map')) continue;
  if (!file.endsWith('.js') && !file.endsWith('.css')) continue;

  const filePath = path.join(DIST_ASSETS, file);
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) continue;

  const content = fs.readFileSync(filePath);
  const gzipSize = zlib.gzipSync(content, { level: 9 }).length;
  const gzipKb = Number((gzipSize / 1024).toFixed(2));
  const rawKb = Number((stat.size / 1024).toFixed(2));

  console.log(`  - ${file}: raw=${rawKb.toFixed(2)} kB | gzip=${gzipKb.toFixed(2)} kB`);

  if (file.endsWith('.js')) {
    totalJsGzip += gzipKb;
    const chunkLimit = file.startsWith('vendor-three-')
      ? BUDGETS.maxVendorThreeGzipKb
      : BUDGETS.maxChunkGzipKb;
    if (gzipKb > chunkLimit) {
      console.error(
        `ERRO: Chunk JS ${file} excedeu o limite individual (${gzipKb.toFixed(2)} kB > ${chunkLimit} kB)`
      );
      hasError = true;
    }
  } else if (file.endsWith('.css')) {
    totalCssGzip += gzipKb;
    if (gzipKb > BUDGETS.maxCssGzipKb) {
      console.error(
        `ERRO: CSS ${file} excedeu o limite (${gzipKb.toFixed(2)} kB > ${BUDGETS.maxCssGzipKb} kB)`
      );
      hasError = true;
    }
  }
}

console.log(
  `\nTotal JS Gzip: ${totalJsGzip.toFixed(2)} kB (Limite: ${BUDGETS.maxTotalJsGzipKb} kB)`
);
console.log(`Total CSS Gzip: ${totalCssGzip.toFixed(2)} kB (Limite: ${BUDGETS.maxCssGzipKb} kB)`);

if (totalJsGzip > BUDGETS.maxTotalJsGzipKb) {
  console.error(
    `ERRO: Total JS excedeu o budget global (${totalJsGzip.toFixed(2)} kB > ${BUDGETS.maxTotalJsGzipKb} kB)`
  );
  hasError = true;
}

if (hasError) {
  process.exit(1);
}

console.log('Todos os limites de Bundle Budget foram respeitados.');
