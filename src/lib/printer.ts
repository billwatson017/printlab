/** Anycubic Kobra X — see docs/kobra-x.md for sources. All units mm. */
export const KOBRA_X = {
  name: 'Anycubic Kobra X',
  bed: { x: 260, y: 260, z: 260 },
  nozzle: 0.4,
  /** Colours loaded in the built-in ACE Gen 2 toolhead unit (expandable to 19 with ACE 2 Pro units). */
  colorSlots: 4,
  maxNozzleTemp: 300,
  maxBedTemp: 100,
  materials: ['PLA', 'PETG', 'TPU', 'PVA', 'PLA-CF', 'PETG-CF'],
} as const;

/**
 * Filament loaded in the printer, by ACE slot. Edit this when you swap spools.
 * Parts whose `color` is one of these colours print from that slot (use `RACK.blue`
 * etc. in models); any other colour takes the next free slot.
 */
export const LOADED = [
  { slot: 1, name: 'White', material: 'PLA', color: '#eff0f1' },
  { slot: 2, name: 'Black', material: 'PLA', color: '#212721' },
  { slot: 3, name: 'Red', material: 'PLA', color: '#e10600' },
  { slot: 4, name: 'Blue', material: 'PLA', color: '#003594' },
] as const;

/** Loaded colours by name, for models: `color: RACK.blue`. */
export const RACK = {
  white: LOADED[0].color,
  black: LOADED[1].color,
  red: LOADED[2].color,
  blue: LOADED[3].color,
} as const;

/** Rules of thumb for FDM on a 0.4 mm nozzle. Models should respect these. */
export const DESIGN_RULES = {
  minWall: 1.2, // 3 perimeters
  minFeature: 0.8, // smallest positive feature that reliably prints
  layerHeight: 0.2,
  clearanceSliding: 0.3, // gap per side for parts that must slide/fit together
  clearancePress: 0.15, // gap per side for a snug press fit
  maxOverhangDeg: 45, // from vertical, before supports are needed
  maxBridge: 30, // unsupported horizontal span
  holeOversize: 0.2, // add to radius of small vertical holes (they print undersize)
} as const;

/** PLA density, g/cm³. */
export const PLA_DENSITY = 1.24;
