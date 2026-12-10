// Builds the prototype .glb assets from the procedural recipes in tools/models.
//
//   npm run build:models
//
// The recipes exist so the whole interaction layer can be finished and tested
// before any artist-made geometry lands. Replacing a prototype later means
// dropping a real .glb into assets/models with the same node names — nothing in
// the app changes.

import { mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { writeFileWithRetry } from './lib/write-file-retry.mjs';

// GLTFExporter reads its assembled Blob back through the DOM FileReader API,
// which Node does not provide. Blob itself is global here, so a four-line shim
// is all that stands between us and a .glb.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReaderShim {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((result) => {
        this.result = result;
        this.onloadend?.();
      });
    }
  };
}

const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

import smartphone from './models/smartphone.mjs';
import turbofan from './models/turbofan.mjs';
import kidney from './models/kidney.mjs';
import lung from './models/lung.mjs';
import eye from './models/eye.mjs';
import pistonEngine from './models/piston-engine.mjs';
import refrigerator from './models/refrigerator.mjs';
import washingMachine from './models/washing_machine.mjs';
import microwave from './models/microwave.mjs';
import riceCooker from './models/rice_cooker.mjs';
import espressoMachine from './models/espresso_machine.mjs';
import mechanicalWatch from './models/mechanical_watch.mjs';
import cordlessDrill from './models/cordless_drill.mjs';
import cyclonicVacuum from './models/cyclonic_vacuum.mjs';
import airConditioner from './models/air_conditioner.mjs';
import heart from './models/heart.mjs';
import rocketEngine from './models/rocket_engine.mjs';
import pinTumblerLock from './models/lock.mjs';
import loudspeaker from './models/loudspeaker.mjs';
import hardDisk from './models/hard_disk.mjs';
import electricMotor from './models/electric_motor.mjs';
import differential from './models/differential.mjs';
import camera from './models/camera.mjs';
import brain from './models/brain.mjs';
import innerEar from './models/inner_ear.mjs';
import tooth from './models/tooth.mjs';
import turboshaftHelicopter from './models/turboshaft_helicopter.mjs';
import earthObservationSatellite from './models/earth_observation_satellite.mjs';
import sewingMachine from './models/sewing_machine.mjs';
import bicycle from './models/bicycle.mjs';
import windTurbine from './models/wind_turbine.mjs';
import marineEngine from './models/marine_engine.mjs';
import robotArm from './models/robot_arm.mjs';
import cncMill from './models/cnc_mill.mjs';
import combineHarvester from './models/combine_harvester.mjs';
import towerCrane from './models/tower_crane.mjs';
import mriScanner from './models/mri_scanner.mjs';
import serverRack from './models/server_rack.mjs';
import observatoryTelescope from './models/observatory_telescope.mjs';
import francisTurbine from './models/francis_turbine.mjs';
import steamLocomotive from './models/steam_locomotive.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'assets/models');

const RECIPES = {
  smartphone,
  turbofan,
  kidney,
  lung,
  eye,
  piston_engine: pistonEngine,
  refrigerator,
  washing_machine: washingMachine,
  microwave,
  rice_cooker: riceCooker,
  espresso_machine: espressoMachine,
  mechanical_watch: mechanicalWatch,
  cordless_drill: cordlessDrill,
  cyclonic_vacuum: cyclonicVacuum,
  air_conditioner: airConditioner,
  heart,
  rocket_engine: rocketEngine,
  lock: pinTumblerLock,
  loudspeaker,
  hard_disk: hardDisk,
  electric_motor: electricMotor,
  differential,
  camera,
  brain,
  inner_ear: innerEar,
  tooth,
  turboshaft_helicopter: turboshaftHelicopter,
  earth_observation_satellite: earthObservationSatellite,
  sewing_machine: sewingMachine,
  bicycle,
  wind_turbine: windTurbine,
  marine_engine: marineEngine,
  robot_arm: robotArm,
  cnc_mill: cncMill,
  combine_harvester: combineHarvester,
  tower_crane: towerCrane,
  mri_scanner: mriScanner,
  server_rack: serverRack,
  observatory_telescope: observatoryTelescope,
  francis_turbine: francisTurbine,
  steam_locomotive: steamLocomotive,
};

const ONLY = new Set(process.argv.slice(2).filter((a) => !a.startsWith('-')));

function stats(root) {
  let triangles = 0;
  const names = [];
  root.traverse((node) => {
    if (!node.isMesh) return;
    names.push(node.name);
    const index = node.geometry.getIndex();
    triangles += (index ? index.count : node.geometry.getAttribute('position').count) / 3;
  });
  return { triangles: Math.round(triangles), names };
}

async function exportGlb(name, root) {
  const exporter = new GLTFExporter();
  const buffer = await exporter.parseAsync(root, { binary: true, onlyVisible: false });
  const file = resolve(OUT, `${name}.glb`);
  writeFileWithRetry(file, Buffer.from(buffer));
  return file;
}

async function main() {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  let failed = false;
  for (const [name, recipe] of Object.entries(RECIPES)) {
    if (ONLY.size && !ONLY.has(name)) continue;
    try {
      const root = recipe();
      root.name = name;
      root.updateMatrixWorld(true);

      const { triangles, names } = stats(root);
      const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
      if (duplicates.length) throw new Error(`duplicate node names: ${[...new Set(duplicates)].join(', ')}`);
      if (names.some((n) => !n)) throw new Error('every mesh must be named — it is the key the content JSON binds to');

      const file = await exportGlb(name, root);
      const kb = Math.round(statSync(file).size / 1024);
      console.log(
        `✓ ${name.padEnd(14)} ${String(names.length).padStart(2)} parts  ${String(triangles).padStart(6)} tris  ${String(kb).padStart(4)} KB`,
      );
      console.log(`  ${names.join(', ')}`);
    } catch (error) {
      failed = true;
      console.error(`✗ ${name}: ${error.message}`);
      if (process.env.DEBUG) console.error(error);
    }
  }
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
