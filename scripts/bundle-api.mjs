// A Vercel não resolve imports de src/ a partir de api/ (FUNCTION_INVOCATION_FAILED).
// A função é escrita em server/whatsapp.ts e empacotada, sem imports relativos, em api/whatsapp.js (versionado).
import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';

export async function bundled() {
  const out = await build({ entryPoints: ['server/whatsapp.ts'], bundle: true, write: false, format: 'esm',
    platform: 'node', target: 'node20', external: ['node:*'], legalComments: 'none',
    banner: { js: '// GERADO por scripts/bundle-api.mjs a partir de server/whatsapp.ts. Não edite.' } });
  return out.outputFiles[0].text;
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) await writeFile('api/whatsapp.js', await bundled());
