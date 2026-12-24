/**
 * pickSources — selects a scene's assets from the shared manifest by name, so it
 * downloads only what it uses. Throws on an unknown name rather than leaving the
 * scene to fail on a missing asset later.
 */
import { sources } from "./sources.js";

export function pickSources(...names) {
  return names.map((name) => {
    const source = sources.find((candidate) => candidate.name === name);
    if (!source) throw new Error(`No asset named "${name}" in sources.js`);
    return source;
  });
}
