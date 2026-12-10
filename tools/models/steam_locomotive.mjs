// 4-6-2 Pacific-class express steam locomotive.
// +X is the front (smokebox & cowcatcher), -X is the cab & firebox, +Y is up,
// and ±Z are the flanks. Every wheelset is centered on its own axle so spin
// motion rotates cleanly in place, while cylinders, valves, crossheads, rods,
// and Walschaerts valve gear align to the real crank throw.

import {
  THREE, TAU, part, pbr, place, roundedBox, box, cylinder, tube, torus,
  sphere, lathe, curve, merge,
} from '../lib/geo.mjs';

const livery = () => pbr('#2e5f6e', { metalness: 0.34, roughness: 0.34 });
const darkSteel = () => pbr('#3c4652', { metalness: 0.58, roughness: 0.40 });
const castIron = () => pbr('#4a535e', { metalness: 0.48, roughness: 0.52 });
const machinedSteel = () => pbr('#cfd7df', { metalness: 0.88, roughness: 0.22 });
const brushedSteel = () => pbr('#9aa6b2', { metalness: 0.78, roughness: 0.34 });
const brass = () => pbr('#d4a347', { metalness: 0.86, roughness: 0.26 });
const copper = () => pbr('#c86d44', { metalness: 0.82, roughness: 0.30 });
const wheelCrimson = () => pbr('#9e2b25', { metalness: 0.28, roughness: 0.44 });
const brick = () => pbr('#a34f36', { metalness: 0.05, roughness: 0.85 });
const glass = () => pbr('#b9d6ea', { metalness: 0.1, roughness: 0.08 });

const at = (x, y, z, rot) => ({ pos: [x, y, z], ...(rot ? { rot } : {}) });
const Z_CYL = [Math.PI / 2, 0, 0];
const X_CYL = [0, 0, Math.PI / 2];

function withoutCollapsedFaces(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const positions = flat.getAttribute('position');
  const keep = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1).sub(a);
    c.fromBufferAttribute(positions, i + 2).sub(a);
    if (b.cross(c).lengthSq() > 1e-16) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === positions.count) return flat;
  const clean = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(flat.attributes)) {
    const values = new Float32Array(keep.length * attr.itemSize);
    keep.forEach((source, index) => {
      for (let component = 0; component < attr.itemSize; component += 1) {
        values[index * attr.itemSize + component] = attr.array[source * attr.itemSize + component];
      }
    });
    clean.setAttribute(name, new THREE.BufferAttribute(values, attr.itemSize));
  }
  return clean;
}

/** Spoked locomotive wheelset centered on (x, y, 0) for clean Z-axis rotation. */
function wheelset(x, y, radius, spokeCount, { crank = false, gaugeHalf = 0.35, rimWidth = 0.072 } = {}) {
  const pieces = [];
  // Central steel axle spanning between hubs
  pieces.push(cylinder(0.052, 0.052, gaugeHalf * 2 + 0.14, 14, at(x, y, 0, Z_CYL)));

  for (const side of [-1, 1]) {
    const z = side * gaugeHalf;
    // Outer steel tire
    pieces.push(tube(radius, radius * 0.85, rimWidth, 18, at(x, y, z, Z_CYL)));
    // Inner flange on track side
    const flangeZ = z - side * (rimWidth * 0.48);
    pieces.push(tube(radius * 1.07, radius * 0.88, 0.018, 18, at(x, y, flangeZ, Z_CYL)));
    // Wheel hub boss
    pieces.push(cylinder(radius * 0.25, radius * 0.25, rimWidth * 1.15, 12, at(x, y, z, Z_CYL)));
    // Radial spokes
    const spokeLen = radius * 0.66;
    const spokeThick = Math.max(0.016, radius * 0.055);
    for (let i = 0; i < spokeCount; i += 1) {
      const angle = (i / spokeCount) * TAU;
      const sx = x + Math.cos(angle) * (radius * 0.54);
      const sy = y + Math.sin(angle) * (radius * 0.54);
      pieces.push(box(spokeLen, spokeThick, rimWidth * 0.42, at(sx, sy, z, [0, 0, angle])));
    }
    // Crescent counterweight opposite crankpin on driving wheels
    if (crank) {
      for (let k = -2; k <= 2; k += 1) {
        const ang = Math.PI + k * 0.24;
        const cx = x + Math.cos(ang) * (radius * 0.72);
        const cy = y + Math.sin(ang) * (radius * 0.72);
        pieces.push(box(radius * 0.24, radius * 0.22, rimWidth * 0.78, at(cx, cy, z, [0, 0, ang])));
      }
      // Crank boss + crankpin extending outward for rods
      const pinX = x + radius * 0.42;
      pieces.push(cylinder(radius * 0.13, radius * 0.13, rimWidth * 1.25, 12, at(pinX, y, z, Z_CYL)));
      pieces.push(cylinder(0.030, 0.030, 0.14, 12, at(pinX, y, z + side * 0.085, Z_CYL)));
    }
  }
  return pieces;
}

export default function steamLocomotive() {
  const g = new THREE.Group();
  const add = (name, geometry, material) => {
    const merged = Array.isArray(geometry) ? merge(geometry) : geometry;
    g.add(part(name, withoutCollapsedFaces(merged), material));
  };

  const Y_BOILER = 0.44;
  const Y_DRV = -0.40;
  const DRV_X = [0.56, -0.34, -1.24];

  // =========================================================================
  // LAYER 0 — OUTER SHELL & EXTERNAL FITTINGS (11 parts)
  // =========================================================================

  // 1. Boiler cladding jacket + Belpaire firebox outer casing + brass bands
  const cladding = [
    tube(0.47, 0.435, 2.58, 24, at(-0.19, Y_BOILER, 0, X_CYL)),
    // Belpaire firebox outer top & sides wrapping -2.18..-1.46
    roundedBox(0.76, 0.96, 0.96, 0.08, 1, at(-1.82, 0.40, 0)),
  ];
  // Decorative polished retaining rings along barrel
  for (const bx of [-1.42, -0.92, -0.42, 0.08, 0.58, 1.05]) {
    cladding.push(torus(0.474, 0.012, 20, 6, at(bx, Y_BOILER, 0, [0, Math.PI / 2, 0])));
  }
  add('boiler_cladding', cladding, livery());

  // 2. Smokebox drum, hinged convex front door, locking darts & saddle
  const smokeboxDoor = lathe(
    [
      [0.01, 0.14],
      [0.14, 0.13],
      [0.29, 0.09],
      [0.40, 0.02],
      [0.42, 0.0],
    ],
    24,
    at(1.94, Y_BOILER, 0, [0, 0, -Math.PI / 2]),
  );
  const smokebox = [
    tube(0.485, 0.445, 0.86, 24, at(1.53, Y_BOILER, 0, X_CYL)),
    torus(0.49, 0.018, 20, 6, at(1.12, Y_BOILER, 0, [0, Math.PI / 2, 0])),
    torus(0.46, 0.020, 20, 6, at(1.94, Y_BOILER, 0, [0, Math.PI / 2, 0])),
    smokeboxDoor,
    // Hinges & center locking dart handles
    box(0.06, 0.03, 0.24, at(1.98, Y_BOILER + 0.14, -0.26)),
    box(0.06, 0.03, 0.24, at(1.98, Y_BOILER - 0.14, -0.26)),
    cylinder(0.036, 0.036, 0.08, 12, at(2.08, Y_BOILER, 0, X_CYL)),
    box(0.025, 0.24, 0.025, at(2.11, Y_BOILER + 0.06, 0, [0.35, 0, 0])),
    box(0.025, 0.22, 0.025, at(2.11, Y_BOILER - 0.05, 0, [-0.55, 0, 0])),
    // Number plate
    roundedBox(0.03, 0.13, 0.22, 0.01, 1, at(2.07, Y_BOILER - 0.22, 0)),
    // Smokebox support saddle bridging down onto cylinder block
    roundedBox(0.68, 0.34, 0.72, 0.03, 1, at(1.56, -0.02, 0)),
  ];
  add('smokebox_shell', smokebox, darkSteel());

  // 3. Tapered cast-iron smokestack with flared brass crown
  const chimneyProfile = [
    [0.19, 0.0],
    [0.16, 0.05],
    [0.115, 0.14],
    [0.125, 0.34],
    [0.165, 0.42],
    [0.155, 0.46],
    [0.115, 0.46],
    [0.095, 0.14],
    [0.11, 0.0],
  ];
  add('smokestack', [
    lathe(chimneyProfile, 24, at(1.58, 0.89, 0)),
    torus(0.16, 0.016, 20, 8, at(1.58, 1.33, 0, [Math.PI / 2, 0, 0])),
  ], castIron());

  // 4. Steam dome housing atop boiler
  add('steam_dome', [
    cylinder(0.24, 0.27, 0.18, 18, at(0.24, 0.94, 0)),
    sphere(0.24, 16, at(0.24, 1.03, 0)),
    torus(0.275, 0.022, 18, 6, at(0.24, 0.87, 0, [Math.PI / 2, 0, 0])),
  ], livery());

  // 5. Sand dome + gravity sand delivery pipes to driving wheels
  const sandParts = [
    cylinder(0.20, 0.23, 0.16, 16, at(-0.56, 0.94, 0)),
    sphere(0.20, 14, at(-0.56, 1.02, 0)),
    torus(0.235, 0.018, 16, 6, at(-0.56, 0.87, 0, [Math.PI / 2, 0, 0])),
  ];
  for (const side of [-1, 1]) {
    sandParts.push(curve([
      [-0.56, 0.92, side * 0.16],
      [-0.48, 0.56, side * 0.49],
      [-0.22, 0.05, side * 0.46],
      [0.24, -0.58, side * 0.38],
    ], 0.016, { segments: 12, radial: 6 }));
    sandParts.push(curve([
      [-0.56, 0.90, side * 0.14],
      [-0.64, 0.50, side * 0.49],
      [-0.68, -0.08, side * 0.44],
      [-0.62, -0.58, side * 0.38],
    ], 0.016, { segments: 12, radial: 6 }));
  }
  add('sand_dome', sandParts, brushedSteel());

  // 6. Engineer's cab with arched roof, spectacle windows & ventilator
  const cab = [
    // Front bulkhead (with cutout opening around boiler backhead)
    roundedBox(0.05, 0.98, 1.24, 0.015, 1, at(-2.16, 0.62, 0)),
    // Side walls (lower waist + corner pillars + upper lintel leaving open side windows)
    ...[-0.60, 0.60].flatMap((z) => [
      roundedBox(0.84, 0.52, 0.045, 0.012, 1, at(-2.54, 0.24, z)),
      box(0.08, 0.56, 0.045, at(-2.17, 0.76, z)),
      box(0.08, 0.56, 0.045, at(-2.54, 0.76, z)),
      box(0.08, 0.56, 0.045, at(-2.91, 0.76, z)),
      box(0.84, 0.12, 0.048, at(-2.54, 1.04, z)),
      // Armrest sill
      roundedBox(0.82, 0.04, 0.075, 0.01, 1, at(-2.54, 0.50, z)),
    ]),
    // Cab floor deck
    roundedBox(0.86, 0.06, 1.24, 0.015, 1, at(-2.54, -0.03, 0)),
    // Arched cab roof built from 5 angled panels + overhang visor
    roundedBox(1.04, 0.045, 0.62, 0.015, 1, at(-2.54, 1.24, 0)),
    roundedBox(1.04, 0.045, 0.44, 0.015, 1, at(-2.54, 1.18, 0.44, [0.34, 0, 0])),
    roundedBox(1.04, 0.045, 0.44, 0.015, 1, at(-2.54, 1.18, -0.44, [-0.34, 0, 0])),
    // Roof ventilator hatch
    roundedBox(0.32, 0.07, 0.36, 0.015, 1, at(-2.54, 1.29, 0)),
  ];
  add('cab_house', cab, livery());

  // 7. Side running boards, brass boiler handrails & cab steps
  const boards = [];
  for (const side of [-1, 1]) {
    const z = side * 0.63;
    boards.push(roundedBox(4.12, 0.042, 0.24, 0.012, 1, at(-0.08, 0.02, z)));
    // Skirt edge
    boards.push(box(4.10, 0.07, 0.02, at(-0.08, -0.01, side * 0.74)));
    // Brass handrail along boiler & smokebox
    boards.push(cylinder(0.015, 0.015, 3.85, 10, at(0.04, 0.62, side * 0.54, X_CYL)));
    for (const hx of [-1.75, -0.95, -0.15, 0.65, 1.45, 1.88]) {
      boards.push(cylinder(0.012, 0.012, 0.09, 8, at(hx, 0.62, side * 0.49, Z_CYL)));
    }
    // Rear cab access ladder & front pilot steps
    boards.push(box(0.04, 0.52, 0.04, at(-2.86, -0.28, side * 0.66)));
    boards.push(box(0.04, 0.52, 0.04, at(-2.68, -0.28, side * 0.66)));
    boards.push(box(0.22, 0.025, 0.09, at(-2.77, -0.24, side * 0.68)));
    boards.push(box(0.22, 0.025, 0.09, at(-2.77, -0.46, side * 0.68)));
  }
  add('running_boards', boards, brushedSteel());

  // 8. Slatted steel cowcatcher / pilot, heavy buffer beam & coupler
  const pilot = [
    // Heavy front buffer beam
    roundedBox(0.16, 0.22, 1.38, 0.02, 1, at(2.14, -0.28, 0)),
    // Top triangular apron frame
    box(0.54, 0.045, 0.10, at(2.38, -0.34, 0.34, [0, -0.52, 0])),
    box(0.54, 0.045, 0.10, at(2.38, -0.34, -0.34, [0, 0.52, 0])),
    // Bottom V rail
    box(0.66, 0.045, 0.07, at(2.36, -0.74, 0.32, [0, -0.56, 0])),
    box(0.66, 0.045, 0.07, at(2.36, -0.74, -0.32, [0, 0.56, 0])),
    // Front knuckle coupler & pocket
    roundedBox(0.26, 0.14, 0.18, 0.02, 1, at(2.34, -0.28, 0)),
    roundedBox(0.14, 0.15, 0.12, 0.02, 1, at(2.49, -0.28, 0.04)),
  ];
  // Slanted pilot bars (V-shaped grid)
  for (let i = -5; i <= 5; i += 1) {
    const zTop = i * 0.10;
    const xTop = 2.18 + (5 - Math.abs(i)) * 0.045;
    const xBot = 2.12 + (5 - Math.abs(i)) * 0.095;
    const zBot = i * 0.115;
    pilot.push(curve([[xTop, -0.34, zTop], [xBot, -0.74, zBot]], 0.017, { segments: 4, radial: 6 }));
  }
  add('cowcatcher_pilot', pilot, darkSteel());

  // 9. Cylindrical locomotive headlamp with parabolic reflector
  add('headlamp', [
    cylinder(0.14, 0.14, 0.22, 20, at(2.04, 0.88, 0, X_CYL)),
    torus(0.145, 0.022, 20, 8, at(2.15, 0.88, 0, [0, Math.PI / 2, 0])),
    cylinder(0.11, 0.04, 0.07, 16, at(2.11, 0.88, 0, X_CYL)),
    // Mounting bracket on smokebox front
    roundedBox(0.18, 0.05, 0.22, 0.01, 1, at(1.98, 0.72, 0)),
    box(0.06, 0.14, 0.14, at(1.94, 0.78, 0)),
  ], brass());

  // 10. Steam-driven air brake compressor & twin main air reservoirs
  const airComp = [
    // Cross-compound finned pump on left flank (-Z)
    cylinder(0.11, 0.11, 0.42, 16, at(0.62, 0.24, -0.62)),
    cylinder(0.10, 0.10, 0.38, 16, at(0.84, 0.22, -0.62)),
    ...Array.from({ length: 6 }, (_, i) => cylinder(0.135, 0.135, 0.016, 16, at(0.62, 0.08 + i * 0.06, -0.62))),
    ...Array.from({ length: 5 }, (_, i) => cylinder(0.125, 0.125, 0.016, 16, at(0.84, 0.08 + i * 0.06, -0.62))),
    // Twin cylindrical main air reservoirs tucked beneath running boards
    cylinder(0.135, 0.135, 1.05, 18, at(-0.12, -0.14, -0.58, X_CYL)),
    sphere(0.135, 14, at(0.40, -0.14, -0.58)),
    sphere(0.135, 14, at(-0.64, -0.14, -0.58)),
    cylinder(0.135, 0.135, 0.96, 18, at(-0.18, -0.14, 0.58, X_CYL)),
    sphere(0.135, 14, at(0.30, -0.14, 0.58)),
    sphere(0.135, 14, at(-0.66, -0.14, 0.58)),
    // Air delivery pipe
    curve([[0.62, 0.04, -0.62], [0.52, -0.14, -0.60], [0.36, -0.14, -0.58]], 0.02, { segments: 10, radial: 8 }),
  ];
  add('air_brake_compressor', airComp, castIron());

  // 11. Twin spring-loaded brass pop safety valves & turret
  add('safety_valves', [
    cylinder(0.13, 0.16, 0.14, 18, at(-1.26, 0.93, 0)),
    cylinder(0.046, 0.052, 0.24, 14, at(-1.26, 1.08, -0.07)),
    cylinder(0.046, 0.052, 0.24, 14, at(-1.26, 1.08, 0.07)),
    torus(0.052, 0.012, 14, 6, at(-1.26, 1.18, -0.07, [Math.PI / 2, 0, 0])),
    torus(0.052, 0.012, 14, 6, at(-1.26, 1.18, 0.07, [Math.PI / 2, 0, 0])),
    cylinder(0.038, 0.042, 0.18, 12, at(-1.42, 1.03, 0)),
  ], brass());

  // =========================================================================
  // LAYER 1 — BOILER INTERNALS & STEAM CIRCUIT (10 parts)
  // =========================================================================

  // 12. Inner steel boiler pressure vessel & front/rear tubeplates
  add('boiler_pressure_shell', [
    tube(0.415, 0.382, 2.52, 20, at(-0.19, Y_BOILER, 0, X_CYL)),
    // Front tubeplate separating boiler water from smokebox
    cylinder(0.40, 0.40, 0.045, 20, at(1.06, Y_BOILER, 0, X_CYL)),
    // Rear firebox tubeplate
    cylinder(0.40, 0.40, 0.045, 20, at(-1.44, Y_BOILER, 0, X_CYL)),
  ], brushedSteel());

  // 13. Inner copper firebox + angled refractory brick arch
  const firebox = [
    // Left, right, front & crown walls leaving bottom open to fire grate
    roundedBox(0.68, 0.70, 0.04, 0.01, 1, at(-1.82, 0.34, 0.36)),
    roundedBox(0.68, 0.70, 0.04, 0.01, 1, at(-1.82, 0.34, -0.36)),
    roundedBox(0.68, 0.05, 0.74, 0.015, 1, at(-1.82, 0.69, 0)),
    roundedBox(0.045, 0.68, 0.72, 0.01, 1, at(-2.14, 0.34, 0)),
    // Sloped brick arch baffle forcing hot flames around crown sheet
    roundedBox(0.44, 0.06, 0.66, 0.015, 1, at(-1.74, 0.28, 0, [0, 0, 0.42])),
  ];
  // Staybolt rows along copper firebox flanks
  for (const side of [-1, 1]) {
    for (let ix = 0; ix < 4; ix += 1) {
      for (let iy = 0; iy < 3; iy += 1) {
        firebox.push(cylinder(0.014, 0.014, 0.08, 8, at(-2.04 + ix * 0.14, 0.16 + iy * 0.18, side * 0.38, Z_CYL)));
      }
    }
  }
  add('copper_firebox', firebox, copper());

  // 14. Rocking cast-iron fire grate & lower ashpan with damper doors
  const grate = [
    roundedBox(0.66, 0.05, 0.68, 0.01, 1, at(-1.82, -0.03, 0)),
    // Tapered ashpan hopper beneath grate
    roundedBox(0.56, 0.16, 0.56, 0.02, 1, at(-1.82, -0.15, 0)),
    // Front & rear draft damper flaps
    box(0.03, 0.12, 0.42, at(-1.51, -0.15, 0, [0, 0, -0.35])),
    box(0.03, 0.12, 0.42, at(-2.13, -0.15, 0, [0, 0, 0.35])),
  ];
  for (let i = -4; i <= 4; i += 1) {
    grate.push(box(0.62, 0.035, 0.032, at(-1.82, 0.01, i * 0.072)));
  }
  add('fire_grate_ashpan', grate, brick());

  // 15. Fire tubes & large upper superheater flues bundle
  const fireTubes = [];
  // 6 large upper flues (housing superheater elements)
  for (const [ty, tz] of [
    [0.64, -0.17], [0.64, 0], [0.64, 0.17],
    [0.49, -0.22], [0.49, 0], [0.49, 0.22],
  ]) {
    fireTubes.push(tube(0.052, 0.042, 2.48, 10, at(-0.19, ty, tz, X_CYL)));
  }
  // 12 smaller lower fire tubes
  for (const [ty, tz] of [
    [0.36, -0.24], [0.36, -0.12], [0.36, 0], [0.36, 0.12], [0.36, 0.24],
    [0.24, -0.20], [0.24, -0.07], [0.24, 0.07], [0.24, 0.20],
    [0.14, -0.12], [0.14, 0], [0.14, 0.12],
  ]) {
    fireTubes.push(cylinder(0.026, 0.026, 2.48, 8, at(-0.19, ty, tz, X_CYL)));
  }
  add('fire_tubes_bundle', fireTubes, copper());

  // 16. Superheater header & hairpin return-bend elements inside upper flues
  const superheater = [
    // Heavy cast superheater header box in upper smokebox
    roundedBox(0.22, 0.16, 0.62, 0.02, 1, at(1.26, 0.68, 0)),
  ];
  for (const [ty, tz] of [
    [0.64, -0.17], [0.64, 0], [0.64, 0.17],
    [0.49, -0.22], [0.49, 0], [0.49, 0.22],
  ]) {
    // Hairpin return loop running from header deep into flue and back
    superheater.push(curve([
      [1.24, 0.68, tz],
      [1.04, ty + 0.016, tz],
      [-1.18, ty + 0.016, tz],
      [-1.24, ty, tz],
      [-1.18, ty - 0.016, tz],
      [1.04, ty - 0.016, tz],
      [1.28, 0.64, tz],
    ], 0.013, { segments: 16, radial: 6 }));
  }
  add('superheater_elements', superheater, machinedSteel());

  // 17. Dome-mounted regulator throttle valve & internal pull-rod
  add('regulator_valve', [
    cylinder(0.11, 0.12, 0.34, 16, at(0.24, 0.92, 0)),
    // Top intake ports head
    cylinder(0.14, 0.12, 0.09, 16, at(0.24, 1.11, 0)),
    // Internal actuating rod running rearward to cab handle
    cylinder(0.018, 0.018, 2.48, 10, at(-0.98, 0.78, 0, X_CYL)),
    // Crank bellcrank inside dome
    box(0.04, 0.16, 0.05, at(0.24, 0.84, 0.08, [0, 0, 0.25])),
  ], brass());

  // 18. Main dry steam pipe & curved smokebox steam delivery branch pipes
  add('dry_steam_pipe', [
    // Main pipe from regulator forward into superheater header
    curve([
      [0.24, 0.78, 0],
      [0.52, 0.72, 0],
      [1.02, 0.70, 0],
      [1.24, 0.68, 0],
    ], 0.048, { segments: 14, radial: 10 }),
    // Left & right superheated delivery pipes curving down inside smokebox to valve chests
    ...[-1, 1].map((side) => curve([
      [1.28, 0.64, side * 0.22],
      [1.42, 0.42, side * 0.38],
      [1.56, 0.12, side * 0.48],
      [1.62, -0.14, side * 0.54],
    ], 0.042, { segments: 16, radial: 10 })),
  ], brass());

  // 19. Blastpipe exhaust nozzle & petticoat draft chimney inside smokebox
  add('blastpipe_petticoat', [
    // Convergent exhaust pipe from cylinder saddle upward
    cylinder(0.075, 0.125, 0.42, 18, at(1.58, 0.24, 0)),
    // Exhaust breeches connecting left & right cylinders
    curve([[1.62, -0.14, -0.44], [1.60, 0.02, -0.18], [1.58, 0.08, 0]], 0.052, { segments: 10, radial: 10 }),
    curve([[1.62, -0.14, 0.44], [1.60, 0.02, 0.18], [1.58, 0.08, 0]], 0.052, { segments: 10, radial: 10 }),
    // Flared petticoat draft bell under smokestack
    cylinder(0.115, 0.19, 0.26, 20, at(1.58, 0.72, 0)),
    // Spark arrestor cone ring
    torus(0.175, 0.015, 18, 8, at(1.58, 0.56, 0, [Math.PI / 2, 0, 0])),
  ], castIron());

  // 20. Cab backhead controls (firehole door, regulator handle, gauges, sight glass)
  add('cab_backhead_controls', [
    // Firebox door surround & butterfly latch
    roundedBox(0.07, 0.24, 0.30, 0.02, 1, at(-2.22, 0.24, 0)),
    // Regulator throttle quadrant & lever
    roundedBox(0.06, 0.28, 0.04, 0.01, 1, at(-2.26, 0.72, 0.04, [0.42, 0, 0])),
    // Reversing screw wheel on right side of cab
    torus(0.11, 0.016, 16, 8, at(-2.36, 0.44, 0.44, [0, Math.PI / 2, 0])),
    cylinder(0.022, 0.022, 0.22, 10, at(-2.28, 0.44, 0.44, X_CYL)),
    // Twin brass Bourdon pressure gauges
    cylinder(0.068, 0.068, 0.04, 16, at(-2.23, 0.76, -0.24, X_CYL)),
    cylinder(0.068, 0.068, 0.04, 16, at(-2.23, 0.76, 0.24, X_CYL)),
    // Boiler water sight glass column
    cylinder(0.018, 0.018, 0.22, 10, at(-2.23, 0.52, -0.28)),
    // Engineer brake stand valve
    cylinder(0.045, 0.055, 0.14, 12, at(-2.38, 0.32, -0.42)),
    box(0.14, 0.02, 0.028, at(-2.38, 0.40, -0.37)),
  ], brass());

  // 21. Live-steam feedwater injectors & copper boiler clack feed pipes
  const injectors = [];
  for (const side of [-1, 1]) {
    // Bronze injector body beneath cab floor
    injectors.push(cylinder(0.055, 0.048, 0.28, 14, at(-2.38, -0.18, side * 0.56, X_CYL)));
    // Copper feed delivery pipe sweeping forward up to boiler top check valve
    injectors.push(curve([
      [-2.24, -0.18, side * 0.56],
      [-1.50, 0.06, side * 0.54],
      [-0.30, 0.14, side * 0.52],
      [0.68, 0.38, side * 0.50],
      [0.78, 0.78, side * 0.24],
    ], 0.020, { segments: 24, radial: 8 }));
    // Top feed clack check valve body
    injectors.push(cylinder(0.048, 0.056, 0.11, 12, at(0.78, 0.80, side * 0.22)));
  }
  add('feedwater_injectors', injectors, copper());

  // =========================================================================
  // LAYER 2 — CYLINDERS, PISTONS & WALSCHAERTS VALVE GEAR (7 parts)
  // =========================================================================

  // 22. Twin double-acting cast-iron steam cylinders + horizontal slidebars
  const cylinders = [];
  for (const side of [-1, 1]) {
    const z = side * 0.56;
    cylinders.push(tube(0.195, 0.145, 0.58, 18, at(1.62, Y_DRV, z, X_CYL)));
    // Bolted front & rear cylinder covers
    cylinders.push(cylinder(0.205, 0.205, 0.045, 16, at(1.92, Y_DRV, z, X_CYL)));
    cylinders.push(cylinder(0.205, 0.205, 0.045, 16, at(1.32, Y_DRV, z, X_CYL)));
    // Twin upper & lower horizontal crosshead slidebars + rear motion bracket
    cylinders.push(box(0.76, 0.032, 0.052, at(0.92, Y_DRV + 0.095, z)));
    cylinders.push(box(0.76, 0.032, 0.052, at(0.92, Y_DRV - 0.095, z)));
    cylinders.push(roundedBox(0.06, 0.30, 0.14, 0.015, 1, at(0.56, Y_DRV, z - side * 0.03)));
  }
  add('steam_cylinders', cylinders, castIron());

  // 23. Machined pistons with sealing rings & piston rods (SLIDE along X)
  const pistons = [];
  for (const side of [-1, 1]) {
    const z = side * 0.56;
    pistons.push(cylinder(0.138, 0.138, 0.11, 20, at(1.62, Y_DRV, z, X_CYL)));
    pistons.push(torus(0.14, 0.010, 20, 6, at(1.65, Y_DRV, z, [0, Math.PI / 2, 0])));
    pistons.push(torus(0.14, 0.010, 20, 6, at(1.59, Y_DRV, z, [0, Math.PI / 2, 0])));
    // Piston rod running rearward into crosshead
    pistons.push(cylinder(0.034, 0.034, 0.68, 12, at(1.26, Y_DRV, z, X_CYL)));
  }
  add('pistons_rods', pistons, machinedSteel());

  // 24. Upper steam valve chests & sliding spool piston valves (SLIDE along X)
  const valves = [];
  for (const side of [-1, 1]) {
    const z = side * 0.54;
    // Hollow valve chamber & twin spool bobbins
    valves.push(tube(0.105, 0.075, 0.52, 18, at(1.62, -0.15, z, X_CYL)));
    valves.push(cylinder(0.070, 0.070, 0.08, 16, at(1.74, -0.15, z, X_CYL)));
    valves.push(cylinder(0.070, 0.070, 0.08, 16, at(1.50, -0.15, z, X_CYL)));
    valves.push(cylinder(0.024, 0.024, 0.62, 10, at(1.48, -0.15, z, X_CYL)));
  }
  add('valve_chests', valves, brass());

  // 25. Sliding crosshead blocks & wrist pins (SLIDE along X)
  const crossheads = [];
  for (const side of [-1, 1]) {
    const z = side * 0.56;
    crossheads.push(roundedBox(0.20, 0.17, 0.12, 0.018, 1, at(0.92, Y_DRV, z)));
    crossheads.push(cylinder(0.036, 0.036, 0.16, 12, at(0.92, Y_DRV, z, Z_CYL)));
  }
  add('crossheads', crossheads, brushedSteel());

  // 26. Forged I-beam main connecting rods (SLIDE + SWING)
  const mainRods = [];
  for (const side of [-1, 1]) {
    const z = side * 0.56;
    // Main beam from crosshead (0.92) to main driving crankpin (-0.16)
    mainRods.push(roundedBox(1.16, 0.075, 0.044, 0.012, 1, at(0.36, Y_DRV, z)));
    // Big-end bearing strap around main crankpin
    mainRods.push(roundedBox(0.14, 0.13, 0.072, 0.02, 1, at(-0.16, Y_DRV, z)));
    // Small-end wrist bearing
    mainRods.push(cylinder(0.055, 0.055, 0.068, 14, at(0.92, Y_DRV, z, Z_CYL)));
  }
  add('main_connecting_rods', mainRods, machinedSteel());

  // 27. Fluted coupling side rods linking all 3 pairs of driving wheels (SLIDE)
  const sideRods = [];
  for (const side of [-1, 1]) {
    const z = side * 0.47;
    sideRods.push(roundedBox(1.92, 0.064, 0.038, 0.01, 1, at(-0.16, Y_DRV, z)));
    for (const dx of DRV_X) {
      sideRods.push(cylinder(0.058, 0.058, 0.064, 14, at(dx + 0.176, Y_DRV, z, Z_CYL)));
    }
  }
  add('coupling_side_rods', sideRods, machinedSteel());

  // 28. Walschaerts valve gear: eccentric cranks, expansion links & combination levers (SWING)
  const valveGear = [];
  for (const side of [-1, 1]) {
    const z = side * 0.63;
    // Return crank on main driving crankpin
    valveGear.push(roundedBox(0.18, 0.045, 0.035, 0.01, 1, at(-0.22, Y_DRV - 0.08, z, [0, 0, 0.65])));
    // Eccentric rod forward to expansion link
    valveGear.push(roundedBox(0.86, 0.032, 0.026, 0.008, 1, at(0.16, -0.34, z, [0, 0, 0.24])));
    // Curved slotted expansion link
    valveGear.push(roundedBox(0.055, 0.28, 0.036, 0.012, 1, at(0.56, -0.20, z, [0, 0, -0.15])));
    // Radius rod from expansion link to combination lever
    valveGear.push(roundedBox(0.62, 0.032, 0.026, 0.008, 1, at(0.86, -0.15, z)));
    // Vertical combination lever linking valve spindle & crosshead union link
    valveGear.push(roundedBox(0.036, 0.34, 0.028, 0.008, 1, at(1.16, -0.27, z)));
    // Reversing reach rod running rearward toward cab
    valveGear.push(cylinder(0.014, 0.014, 2.55, 8, at(-0.76, -0.06, side * 0.62, X_CYL)));
  }
  add('walschaerts_gear', valveGear, brushedSteel());

  // =========================================================================
  // LAYER 3 — CHASSIS, WHEELS, BOGIES & SUSPENSION (9 parts)
  // =========================================================================

  // 29. Twin cut-steel bar main frame, cross-stretchers & trailing cradle
  const frame = [];
  for (const side of [-1, 1]) {
    const z = side * 0.255;
    // Main longitudinal steel frame rail
    frame.push(roundedBox(4.82, 0.24, 0.055, 0.014, 1, at(-0.18, -0.34, z)));
    // Hornblock axlebox pedestals framing the 3 driving axles
    for (const dx of DRV_X) {
      frame.push(box(0.075, 0.28, 0.068, at(dx - 0.14, -0.42, z)));
      frame.push(box(0.075, 0.28, 0.068, at(dx + 0.14, -0.42, z)));
    }
    // Rear trailing truck radial arm cradle
    frame.push(roundedBox(0.88, 0.14, 0.055, 0.012, 1, at(-2.06, -0.48, side * 0.44)));
  }
  // Transverse frame cross-stretchers & rear dragbox
  for (const sx of [1.85, 1.02, 0.12, -0.78, -1.68, -2.56]) {
    frame.push(roundedBox(0.14, 0.20, 0.56, 0.015, 1, at(sx, -0.32, 0)));
  }
  add('bar_main_frame', frame, darkSteel());

  // 30. Front 4-wheel swiveling leading bogie frame & pivot bolster
  const bogieFrame = [
    roundedBox(0.92, 0.12, 0.055, 0.012, 1, at(1.63, -0.56, 0.44)),
    roundedBox(0.92, 0.12, 0.055, 0.012, 1, at(1.63, -0.56, -0.44)),
    // Central swivel bolster & kingpin
    roundedBox(0.24, 0.14, 0.88, 0.02, 1, at(1.63, -0.54, 0)),
    cylinder(0.075, 0.075, 0.18, 14, at(1.63, -0.44, 0)),
  ];
  add('leading_bogie_frame', bogieFrame, castIron());

  // 31 & 32. Leading 4-wheel bogie spoked axles (SPIN fast)
  add('leading_axle_front', wheelset(1.92, -0.61, 0.21, 8), wheelCrimson());
  add('leading_axle_rear', wheelset(1.34, -0.61, 0.21, 8), wheelCrimson());

  // 33, 34, 35. Three coupled 2-meter spoked driving wheelsets (SPIN)
  add('front_driving_axle', wheelset(DRV_X[0], Y_DRV, 0.42, 14, { crank: true }), wheelCrimson());
  add('main_driving_axle', wheelset(DRV_X[1], Y_DRV, 0.42, 14, { crank: true }), wheelCrimson());
  add('rear_driving_axle', wheelset(DRV_X[2], Y_DRV, 0.42, 14, { crank: true }), wheelCrimson());

  // 36. Rear trailing spoked wheelset supporting firebox (SPIN)
  add('trailing_truck', wheelset(-2.06, -0.55, 0.27, 10), wheelCrimson());

  // 37. Multi-leaf steel springs, equalizing beams & clasp brake rigging
  const susp = [];
  for (const side of [-1, 1]) {
    const z = side * 0.255;
    // Multi-leaf spring packs above each driving axlebox
    for (const dx of DRV_X) {
      susp.push(roundedBox(0.46, 0.065, 0.075, 0.015, 1, at(dx, -0.18, z)));
      susp.push(roundedBox(0.32, 0.045, 0.080, 0.010, 1, at(dx, -0.14, z)));
      // Clasp brake shoe pressed behind driving wheel tread
      susp.push(roundedBox(0.075, 0.24, 0.072, 0.015, 1, at(dx - 0.44, Y_DRV - 0.02, side * 0.35, [0, 0, -0.12])));
    }
    // Equalizing beam levers linking adjacent springs
    susp.push(box(0.44, 0.045, 0.045, at(0.11, -0.22, z)));
    susp.push(box(0.44, 0.045, 0.045, at(-0.79, -0.22, z)));
    // Brake pull rod spanning driving wheels
    susp.push(cylinder(0.016, 0.016, 2.05, 8, at(-0.46, -0.56, side * 0.33, X_CYL)));
  }
  // Under-frame brake actuator cylinder
  susp.push(cylinder(0.095, 0.095, 0.32, 14, at(-1.62, -0.54, 0, X_CYL)));
  add('leaf_springs_brakes', susp, castIron());

  return g;
}
