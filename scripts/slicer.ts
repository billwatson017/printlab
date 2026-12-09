// Anycubic Slicer Next integration shared by `npm run slice` and the viewer's Slice button
// (the dev-server endpoint in vite.config.ts).
//
// Anycubic Slicer Next (an OrcaSlicer fork) has a headless CLI and ships the official
// Kobra X printer / process / filament profiles as JSON inside the app bundle, so we
// slice with exactly what the app's own Slice button would use. Its Print button then
// sends the job to the printer over Wi-Fi.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { LOADED } from '../src/lib/printer';

export const APP = process.env.ANYCUBIC_SLICER_APP ?? '/Applications/AnycubicSlicerNext.app';
export const SLICER_NAME = 'Anycubic Slicer Next';
export const DOWNLOAD_PAGE =
  'https://wiki.anycubic.com/en/software-and-app/new-page-anycubic-slicer-beta(orca-version)/anycubic-slicer-next-(orca-version)-update-record';
const BIN = join(APP, 'Contents/MacOS/AnycubicSlicerNext');
const PROFILES = join(APP, 'Contents/Resources/profiles/Anycubic');

export const PRINTER = 'Anycubic Kobra X 0.4 nozzle';
export const DEFAULT_LAYER = '0.20mm Standard';
export const DEFAULT_FILAMENT = 'Anycubic PLA';

const ROOT = resolve(import.meta.dirname, '..');
const run = promisify(execFile);

export function slicerInstalled(): boolean {
  return existsSync(BIN);
}

function requireSlicer() {
  if (!slicerInstalled()) {
    throw new Error(`${SLICER_NAME} not found at ${APP}. Run \`npm run setup\` for install steps.`);
  }
}

let cachedVersion: string | undefined;
export function slicerVersion(): string {
  if (cachedVersion) return cachedVersion;
  requireSlicer();
  const out = execFileSync(BIN, ['--help'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return (cachedVersion = /AnycubicSlicerNext-([\d.]+)/.exec(out)?.[1] ?? 'unknown');
}

/** Presets for the Kobra X 0.4 nozzle that ship with the installed app. */
function presets(kind: 'process' | 'filament'): string[] {
  if (!slicerInstalled()) return [];
  const suffix = ` @${PRINTER}.json`;
  return readdirSync(join(PROFILES, kind))
    .filter((f) => f.endsWith(suffix) && !f.includes('(('))
    .map((f) => f.slice(0, -suffix.length))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}
export const layers = () => presets('process');
export const filaments = () => presets('filament');

type Profile = Record<string, unknown> & { name?: string; inherits?: string };

function flat(kind: string, name: string): Profile {
  const file = join(PROFILES, kind, `${name}.json`);
  if (!existsSync(file)) throw new Error(`No ${kind} profile "${name}" in ${SLICER_NAME} ${slicerVersion()}`);
  const p: Profile = JSON.parse(readFileSync(file, 'utf8'));
  const merged: Profile = { ...(p.inherits ? flat(kind, p.inherits) : {}), ...p };
  delete merged.inherits;
  return merged;
}

/**
 * Path to a profile the CLI can load. Anycubic's bundled profiles are usually complete
 * already and are used in place; ones that inherit, or that need overrides, are
 * flattened into .cache/ (keeping their system name and origin, which the CLI's
 * printer-compatibility check relies on).
 */
function profileFile(kind: 'machine' | 'process' | 'filament', name: string, overrides: Record<string, unknown> = {}, variant = ''): string {
  const original = join(PROFILES, kind, `${name}.json`);
  if (existsSync(original) && !Object.keys(overrides).length && !JSON.parse(readFileSync(original, 'utf8')).inherits) return original;
  const p = { ...flat(kind, name), ...overrides };
  const dir = join(ROOT, '.cache/slicer-profiles', `v${slicerVersion()}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${kind}--${name}${variant}.json`);
  writeFileSync(file, JSON.stringify(p, null, 2));
  return file;
}

export interface SliceOptions {
  layer?: string;
  filament?: string;
  /** Turn on tree supports (the Kobra X profiles ship with supports off). */
  supports?: boolean;
}

export interface SliceSummary {
  /** seconds, the slicer's "normal mode" estimate */
  time: number;
  layers: number;
  /** grams, everything that leaves the nozzle */
  weight: number;
  /** metres of filament */
  length: number;
  /** grams of support material */
  support: number;
  /** grams of prime tower / flush */
  purge: number;
  colourChanges: number;
}

export interface SliceResult {
  slicer: string;
  version: string;
  printer: string;
  layer: string;
  filament: string;
  supports: boolean;
  seconds: number;
  summary: SliceSummary;
  /** absolute path of the sliced project to open in the slicer */
  project: string;
  gcode: string;
}

/** Slice a 3MF already on disk. Output goes to out/sliced/<id>/. */
export async function slice3mf(id: string, model3mf: string, opts: SliceOptions = {}): Promise<SliceResult> {
  requireSlicer();
  const layer = opts.layer ?? DEFAULT_LAYER;
  const filament = opts.filament ?? DEFAULT_FILAMENT;
  const supports = opts.supports ?? false;
  const machineFile = profileFile('machine', PRINTER);
  const processFile = profileFile(
    'process', `${layer} @${PRINTER}`,
    supports ? { enable_support: '1', support_type: 'tree(auto)' } : {},
    supports ? '--supports' : '',
  );
  // One filament per loaded spool, so slot numbers and colours match the printer.
  const filamentFiles = LOADED.map((f) =>
    profileFile('filament', `${filament} @${PRINTER}`, { filament_colour: [f.color.toUpperCase()] }, `--slot${f.slot}`),
  );

  const outDir = join(ROOT, 'out/sliced', id);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const t0 = Date.now();
  let log = '';
  try {
    const r = await run(BIN, [
      '--slice', '0',
      '--load-settings', `${machineFile};${processFile}`,
      '--load-filaments', filamentFiles.join(';'),
      '--export-3mf', `${id}.gcode.3mf`,
      '--outputdir', outDir,
      model3mf,
    ], { maxBuffer: 64 * 1024 * 1024 });
    log = r.stdout + r.stderr;
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message: string };
    log = `${err.stdout ?? ''}${err.stderr ?? ''}`;
  }
  const gcode = join(outDir, 'plate_1.gcode');
  if (!existsSync(gcode)) {
    const errors = log.split('\n').filter((l) => /\[(error|fatal)\]|error/i.test(l)).slice(-6).join('\n');
    throw new Error(`${SLICER_NAME} failed to slice${errors ? `:\n${errors}` : ''}`);
  }
  return {
    slicer: SLICER_NAME,
    version: slicerVersion(),
    printer: PRINTER,
    layer,
    filament,
    supports,
    seconds: (Date.now() - t0) / 1000,
    summary: readGcode(readFileSync(gcode, 'utf8')),
    project: join(outDir, `${id}.gcode.3mf`),
    gcode,
  };
}

/** Headline numbers from the G-code: header comments, plus per-feature extrusion totals. */
function readGcode(g: string): SliceSummary {
  const comment = (re: RegExp) => re.exec(g)?.[1];
  const sumList = (s?: string) => (s ?? '0').split(',').reduce((a, x) => a + (Number(x) || 0), 0);

  // Multi-colour G-code repeats this per layer; the summary near the end is the total.
  const t = [...g.matchAll(/^; estimated printing time \(normal mode\) = ([^=\n]+)$/gm)].at(-1)?.[1] ?? '';
  const unit = (u: string) => Number(new RegExp(`(\\d+)${u}`).exec(t)?.[1] ?? 0);
  const time = unit('d') * 86400 + unit('h') * 3600 + unit('m') * 60 + unit('s');

  const diameter = Number(comment(/^; filament_diameter: ([\d.]+)/m) ?? 1.75);
  const density = Number(comment(/^; filament_density: ([\d.]+)/m) ?? 1.24);
  const gramsPerMm = Math.PI * (diameter / 2) ** 2 * density / 1000;

  // Walk the moves once, totalling extrusion by ;TYPE: section.
  // Retractions are paid back by the next forward move, so only extrusion beyond the
  // pending retraction counts as plastic laid down.
  let relative = false, type = '', lastE = 0, tools = 0, retracted = 0;
  const byType = new Map<string, number>();
  for (const line of g.split('\n')) {
    if (line.startsWith(';TYPE:')) { type = line.slice(6).trim(); continue; }
    if (line.startsWith('M83')) relative = true;
    else if (line.startsWith('M82')) relative = false;
    else if (/^T\d+\b/.test(line)) tools++;
    else if (/^G[0123]\b/.test(line)) {
      const e = /\bE(-?[\d.]+)/.exec(line);
      if (!e) continue;
      const v = Number(e[1]);
      const d = relative ? v : v - lastE;
      if (!relative) lastE = v;
      if (d < 0) retracted -= d;
      else if (d > 0) {
        const payback = Math.min(d, retracted);
        retracted -= payback;
        if (d > payback) byType.set(type, (byType.get(type) ?? 0) + d - payback);
      }
    } else if (/^G92\b.*\bE/.test(line)) lastE = Number(/\bE(-?[\d.]+)/.exec(line)?.[1] ?? 0);
  }
  const grams = (match: RegExp) =>
    [...byType].filter(([k]) => match.test(k)).reduce((a, [, mm]) => a + mm, 0) * gramsPerMm;

  return {
    time,
    layers: Number(comment(/^; total layer number: (\d+)/m) ?? 0),
    weight: sumList(comment(/^; total filament used \[g\] = (.+)$/m)),
    length: sumList(comment(/^; filament used \[mm\] = (.+)$/m)) / 1000,
    support: grams(/support/i),
    // Purge happens partly in custom toolchange code, so take it as whatever is not model or support.
    purge: Math.max(0, sumList(comment(/^; total filament used \[g\] = (.+)$/m)) - grams(/^(?!.*(support|custom|prime|flush|wipe)).+/i) - grams(/support/i)),
    colourChanges: Number(comment(/^; total filament change = (\d+)/m) ?? Math.max(0, tools - 1)),
  };
}

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** Open a sliced project in Anycubic Slicer Next (macOS), ready for its Print button. */
export function openInSlicer(project: string): void {
  execFile('open', ['-a', APP, project]);
}
