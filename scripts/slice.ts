// Usage: npm run slice <model-id> [--layer "0.20mm Standard"] [--filament "Anycubic PLA"] [--supports] [--open]
//        npm run slice -- --list     (show the layer and filament presets)
//
// --supports is implied for models that declare `supports: true`.
// Builds the model with its default params, slices it with Anycubic Slicer Next for the
// Kobra X, and prints time / filament / supports. Output: out/sliced/<id>/.
// --open opens the result in Anycubic Slicer Next, where its Print button sends it.
// The viewer's Slice button does the same with the params you have set.
import { mkdirSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { to3MF } from '../src/lib/export';
import { buildModel, modelIds } from './load';
import {
  DEFAULT_FILAMENT, DEFAULT_LAYER, filaments, formatTime, layers, openInSlicer, slice3mf, slicerVersion, SLICER_NAME,
} from './slicer';

const ROOT = resolve(import.meta.dirname, '..');
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    layer: { type: 'string', default: DEFAULT_LAYER },
    filament: { type: 'string', default: DEFAULT_FILAMENT },
    supports: { type: 'boolean', default: false },
    open: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
  },
});

try {
  if (values.list) {
    console.log(`${SLICER_NAME} ${slicerVersion()}\nLayers: ${layers().join(', ')}\nFilaments: ${filaments().join(', ')}`);
    process.exit(0);
  }

  const id = positionals[0];
  if (!id || !modelIds().includes(id)) {
    console.error(
      `Usage: npm run slice <model> [--layer "${DEFAULT_LAYER}"] [--filament "${DEFAULT_FILAMENT}"] [--supports] [--open]\n` +
        `Models: ${modelIds().join(', ')}\nPresets: npm run slice -- --list`,
    );
    process.exit(1);
  }

  const { def, parts } = await buildModel(id);
  const supports = values.supports || !!def.supports;
  const model3mf = resolve(ROOT, 'out', `${id}.3mf`);
  mkdirSync(resolve(ROOT, 'out'), { recursive: true });
  writeFileSync(model3mf, to3MF(def.title, parts, { supports }));

  const r = await slice3mf(id, model3mf, { layer: values.layer, filament: values.filament, supports });
  const s = r.summary;
  console.log(`✓ ${id} sliced in ${r.seconds.toFixed(1)} s with ${r.slicer} ${r.version}`);
  console.log(`  ${r.printer} · ${r.layer} · ${r.filament} · supports ${r.supports ? 'on (tree)' : 'off'}`);
  console.log(`  print time ${formatTime(s.time)} · ${s.layers} layers · ${s.weight.toFixed(1)} g (${s.length.toFixed(2)} m)`);
  console.log(`  support material ${s.support.toFixed(1)} g · colour changes ${s.colourChanges} (purge ${s.purge.toFixed(1)} g)`);
  console.log(`  ${relative(ROOT, r.project)}`);
  if (values.open) openInSlicer(r.project);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
