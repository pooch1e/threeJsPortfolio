/**
 * framing — how far back a perspective camera must stand for a sphere to fit
 * the viewport, whichever of its two sides is the tighter.
 */
const toRadians = (degrees) => (degrees * Math.PI) / 180;

export const fitDistance = ({ radius, fov, aspect }) => {
  const halfVertical = toRadians(fov) / 2;
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * aspect);

  return radius / Math.sin(Math.min(halfVertical, halfHorizontal));
};
