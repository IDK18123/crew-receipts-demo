/**
 * Dumps the 009 timeline (voice starts, cuts, story beats, buses) to JSON for the offline mixer.
 *   node_modules/.bin/esbuild scripts/city-dump.ts --bundle --platform=node --format=esm --outfile=out/city-dump.mjs --log-level=error
 *   node out/city-dump.mjs > public/audio/city/timeline.json
 */
import {CITY_TIMELINE} from '../src/productions/the-last-city/episode';
import {TIMING} from '../src/productions/the-last-city/timing';

const clips = Object.fromEntries(Object.entries(TIMING).map(([k, v]) => [k, {duration: v.duration, speech: v.speech, phrases: v.phrases}]));
process.stdout.write(JSON.stringify({...CITY_TIMELINE, clips}, null, 1));
