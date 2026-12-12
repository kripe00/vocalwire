import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Plugin, build as viteBuild, defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIRTUAL_WORKLET_ID = 'virtual:vocalwire-worklet-code';
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_WORKLET_ID}`;

function vocalWireWorkletPlugin(): Plugin {
  let cachedCode: string | null = null;
  let building: Promise<string> | null = null;

  const compileWorklet = async (): Promise<string> => {
    if (cachedCode) return cachedCode;
    if (building) return building;

    building = (async () => {
      const result = await viteBuild({
        configFile: false,
        logLevel: 'silent',
        build: {
          write: false,
          minify: true,
          target: 'es2022',
          lib: {
            entry: path.resolve(__dirname, 'src/dsp/vocalwireWorklet.ts'),
            formats: ['iife'],
            name: 'VocalWireWorklet',
            fileName: () => 'worklet.js',
          },
        },
      });
      const firstOutput = Array.isArray(result) ? result[0] : result;
      if (!('output' in firstOutput) || !firstOutput.output[0] || firstOutput.output[0].type !== 'chunk') {
        throw new Error('Failed to bundle VocalWire AudioWorklet in memory.');
      }
      cachedCode = firstOutput.output[0].code;
      return cachedCode;
    })();

    try {
      return await building;
    } finally {
      building = null;
    }
  };

  return {
    name: 'vocalwire-inline-worklet',
    resolveId(id) {
      if (id === VIRTUAL_WORKLET_ID) {
        return RESOLVED_VIRTUAL_ID;
      }
      return null;
    },
    async load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        const code = await compileWorklet();
        return `export default ${JSON.stringify(code)};`;
      }
      return null;
    },
    handleHotUpdate(ctx) {
      if (ctx.file.includes('/src/dsp/') || ctx.file.includes('\\src\\dsp\\')) {
        cachedCode = null;
        const mod = ctx.server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID);
        if (mod) {
          ctx.server.moduleGraph.invalidateModule(mod);
          ctx.server.ws.send({ type: 'full-reload', path: '*' });
          return [...ctx.modules, mod];
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), vocalWireWorkletPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    cors: true,
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
  },
});
