/**
 * Dumps the 008 timeline (voice starts, cut points, story beats) to JSON for the offline mixer.
 *   node_modules/.bin/esbuild scripts/dump-train.ts --bundle --platform=node --format=esm --outfile=out/dump-train.mjs --log-level=error
 *   node out/dump-train.mjs > public/audio/train/timeline.json
 */
import {TRAIN_TIMELINE} from '../src/scenes/the-last-train';
import {TIMING} from '../src/scenes/train-timing';

const clips = Object.fromEntries(Object.entries(TIMING).map(([k, v]) => [k, {duration: v.duration, speech: v.speech, phrases: v.phrases}]));
process.stdout.write(JSON.stringify({...TRAIN_TIMELINE, clips}, null, 1));
