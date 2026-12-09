import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { filaments, layers, openInSlicer, slice3mf, slicerInstalled, SLICER_NAME } from './scripts/slicer';

/**
 * Dev-server endpoints behind the viewer's Slice button:
 *   GET  /api/slice/options            -> { slicer, installed, layers, filaments }
 *   POST /api/slice?id=&layer=&filament=&slots=&supports=1   body: the model's 3MF -> SliceResult
 *   POST /api/slice/open?id=           opens out/sliced/<id>/<id>.gcode.3mf in Anycubic Slicer Next (its Print button sends it)
 */
function slicerPlugin(): Plugin {
  const json = (res: import('node:http').ServerResponse, status: number, body: unknown) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  };
  const safeId = (id: string | null) => (id && /^[a-z0-9-]+$/.test(id) ? id : null);

  return {
    name: 'printlab-slicer',
    configureServer(server) {
      server.middlewares.use('/api/slice', async (req, res) => {
        const url = new URL(req.url ?? '/', 'http://x');
        try {
          if (req.method === 'GET' && url.pathname === '/options') {
            return json(res, 200, { slicer: SLICER_NAME, installed: slicerInstalled(), layers: layers(), filaments: filaments() });
          }
          const id = safeId(url.searchParams.get('id'));
          if (req.method !== 'POST' || !id) return json(res, 400, { error: 'bad request' });
          const project = resolve(import.meta.dirname, 'out/sliced', id, `${id}.gcode.3mf`);
          if (url.pathname === '/open') {
            openInSlicer(project);
            return json(res, 200, { ok: true });
          }
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const model3mf = resolve(import.meta.dirname, 'out', `${id}.3mf`);
          mkdirSync(resolve(import.meta.dirname, 'out'), { recursive: true });
          writeFileSync(model3mf, Buffer.concat(chunks));
          const layer = url.searchParams.get('layer') ?? undefined;
          const filament = url.searchParams.get('filament') ?? undefined;
          if (layer && !layers().includes(layer)) return json(res, 400, { error: `unknown layer ${layer}` });
          if (filament && !filaments().includes(filament)) return json(res, 400, { error: `unknown filament ${filament}` });
          const slots = Number(url.searchParams.get('slots') ?? 1);
          json(res, 200, await slice3mf(id, model3mf, { layer, filament, slots, supports: url.searchParams.get('supports') === '1' }));
        } catch (e) {
          json(res, 500, { error: (e as Error).message });
        }
      });
    },
  };
}

export default defineConfig({
  // manifold-3d locates its .wasm via import.meta.url; pre-bundling breaks that.
  optimizeDeps: { exclude: ['manifold-3d'] },
  server: { port: 5190 },
  plugins: [slicerPlugin()],
});
