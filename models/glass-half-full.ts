import type { Manifold as M } from 'manifold-3d';
import { clean, defineModel } from '../src/lib/model';
import { RACK } from '../src/lib/printer';

export default defineModel({
  title: 'Glass half full',
  description:
    'A round little character that is half glass, half water: an egg-shaped body, white on top and blue below the water line, two oval eyes right at the surface, and two stubby blue legs.',
  printNotes:
    'PLA, 3 colours from the loaded rack: Glass white (slot 1), Eyes black (slot 2), Water and Legs blue (slot 4). A translucent white top would make it a real glass. Print standing on its legs with tree supports under the round belly; they snap off the smooth underside. The inlaid eyes need a black colour change on every layer they span, which is most of the purge.',
  supports: true, // round belly
  params: {
    total: { value: 76.2, min: 30, max: 250, step: 0.1, label: 'Total height (mm, 76.2 = 3 in)' },
    // Shape: proportions in mm at the drawing's natural size (52 mm tall); Total height scales them all.
    width: { value: 60, min: 30, max: 140, step: 1, label: 'Shape: body width' },
    height: { value: 41, min: 20, max: 100, step: 1, label: 'Shape: body height' },
    depth: { value: 44, min: 20, max: 100, step: 1, label: 'Shape: body depth, front to back' },
    legs: { value: 11, min: 4, max: 30, step: 0.5, label: 'Shape: leg height below the body' },
    water: { value: 0.4, min: 0.15, max: 0.85, step: 0.01, label: 'Water level (fraction of body height)' },
  },
  build: (m, p) => {
    const { Manifold, CrossSection } = m;
    const k = p.total / (p.legs + p.height); // uniform scale to the requested total height
    const W = p.width * k, H = p.height * k, D = p.depth * k, L = p.legs * k;
    const a = W / 2, b = D / 2, c = H / 2;
    const s = W / 60; // proportions below are taken from the drawing at 60 mm wide
    const zc = L + c; // body centre height
    const ellipsoid = (ra: number, rb: number, rc: number) =>
      Manifold.sphere(1, 96).scale([ra, rb, rc]).translate(0, 0, zc);

    const body = ellipsoid(a, b, c);

    // Legs: rounded blocks, a little wider at the foot, running up into the body.
    const legW = 20 * s, legD = Math.min(18 * s, D * 0.45), legX = 14 * s, r = 4 * s;
    const rounded = (w: number, d: number) => CrossSection.square([w - 2 * r, d - 2 * r], true).offset(r, 'Round', 2, 24);
    const leg = (side: number) => {
      const foot = Manifold.extrude(rounded(legW - 0.8, legD - 0.8), 0.4); // elephant's-foot chamfer
      const top = Manifold.extrude(rounded(legW - 2 * s, legD - 1 * s), 0.01).translate(-side * 0.6 * s, 0, zc);
      return Manifold.hull([foot, Manifold.extrude(rounded(legW, legD), 0.01).translate(0, 0, 0.4), top]).translate(side * legX, 0, 0);
    };
    const legs = Manifold.union([leg(-1), leg(1)]).subtract(body);

    // Eyes: tall ovals inlaid 1.2 mm into the front, centred a little above the water line.
    const eyeW = 3.6 * s, eyeH = 8 * s, eyeX = 9 * s, inlay = 1.2;
    const waterZ = L + H * p.water;
    const eyeZ = waterZ + 2.5 * s;
    const shell = body.subtract(ellipsoid(a - inlay, b - inlay, c - inlay));
    const eyePrism = (x: number) =>
      Manifold.extrude(CrossSection.circle(0.5, 48).scale([eyeW, eyeH]), b + 1)
        .rotate([90, 0, 0]) // extrude toward -Y (the front)
        .translate(x, 0, eyeZ);
    const eyes = Manifold.union([eyePrism(-eyeX), eyePrism(eyeX)]).intersect(shell);

    // Split the body at the water line.
    const below: M = Manifold.cube([W + 2, D + 2, waterZ + 1]).translate(-(W + 2) / 2, -(D + 2) / 2, -1);
    const water = body.intersect(below).subtract(eyes);
    const glass = body.subtract(below).subtract(eyes);

    return [
      { name: 'Glass', color: RACK.white, shape: clean(m, glass) },
      { name: 'Water', color: RACK.blue, shape: clean(m, water) },
      { name: 'Legs', color: RACK.blue, shape: clean(m, legs) },
      { name: 'Eyes', color: RACK.black, shape: clean(m, eyes) },
    ];
  },
});
