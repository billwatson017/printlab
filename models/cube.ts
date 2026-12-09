import { defineModel } from '../src/lib/model';

export default defineModel({
  title: 'Cube',
  description: 'A plain cube with a small chamfer on the bottom edges. A quick first print to check the printer and the slicing setup.',
  printNotes: 'Any PLA, single colour, no supports, print as-is. Sized for about a 10 minute print at 0.20 mm layers.',
  params: {
    size: { value: 14, min: 5, max: 60, step: 0.5, label: 'Size (mm)' },
  },
  build: ({ Manifold, CrossSection }, p) => {
    const s = p.size;
    const foot = 0.4; // bottom chamfer against elephant's foot
    const cube = Manifold.hull([
      Manifold.extrude(CrossSection.square([s - 2 * foot, s - 2 * foot], true), 0.01),
      Manifold.extrude(CrossSection.square([s, s], true), s - foot).translate(0, 0, foot),
    ]);
    return [{ name: 'Cube', color: '#f97316', shape: cube }];
  },
});
