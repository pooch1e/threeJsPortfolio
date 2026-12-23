/**
 * flowerHelpers — turns the flower model's vertices into the particle buffers
 * the simulation starts from, kept pure so it can be tested.
 */

/* Longest side of the bounding box, or 0 for no points. */
export function longestSpan(positions) {
  if (positions.length === 0) return 0;

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];

  positions.forEach((value, index) => {
    const axis = index % 3;
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  });

  return Math.max(...max.map((value, axis) => value - min[axis]));
}

/* Packs xyz scaled to `targetSpan`, plus a random starting life in w so the
   particles do not all reset on the same tick. */
export function buildRestParticles(positions, targetSpan, random = Math.random) {
  const count = positions.length / 3;
  const span = longestSpan(positions);
  const scale = span > 0 ? targetSpan / span : 1;
  const particles = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    particles[i * 4] = positions[i * 3] * scale;
    particles[i * 4 + 1] = positions[i * 3 + 1] * scale;
    particles[i * 4 + 2] = positions[i * 3 + 2] * scale;
    particles[i * 4 + 3] = random();
  }

  return particles;
}
