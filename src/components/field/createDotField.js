/**
 * createDotField — factory for a full-viewport canvas of square dots that draws
 * whichever pattern it is given and keeps a decaying trail of heat behind the
 * pointer.
 *
 * Every cell eases from wherever it is towards its target at its own rate, so
 * changing pattern mid-change retargets the cells instead of restarting. Drawing
 * is stepped to STEP_MS because the look is deliberately coarse, which also
 * leaves most of each frame free for the page.
 *
 * With `reducedMotion` nothing loops: each pattern is drawn once, as a still.
 */
import { clamp01, hash } from "./patterns";

const STEP_MS = 1000 / 30;
const MAX_STEP_SECONDS = 0.1;
const MAX_PIXEL_RATIO = 2;
const COMPACT_BREAKPOINT = 768;

const LEVELS = 4;
const HEAT_RADIUS = 3.2;
const HEAT_DECAY_PER_SECOND = 1.9;
const HEAT_VISIBLE = 0.12;

const RIPPLE_SPEED = 26;
const RIPPLE_WIDTH = 1.6;
const RIPPLE_LIFE_SECONDS = 1.1;

const STILL_TIME = 2;

export const layoutFor = (width, height) =>
  width < COMPACT_BREAKPOINT
    ? { cell: 11, centreX: width / 2, centreY: 156, radius: Math.min(width * 0.36, 118) }
    : {
        cell: 16,
        centreX: width * 0.7,
        centreY: height / 2,
        radius: Math.min(width * 0.25, height * 0.38),
      };

export const createDotField = ({ canvas, pattern, colours, reducedMotion = false }) => {
  const context = canvas.getContext("2d");
  if (!context) return { setPattern() {}, destroy() {} };

  let currentPattern = pattern;
  let layout;
  let cols = 0;
  let rows = 0;
  let values;
  let heat;
  let rates;
  let pointer = null;
  let ripples = [];
  let frameId = null;
  let lastStepAt = 0;
  let seconds = STILL_TIME;

  const targetAt = (col, row) => {
    const x = ((col + 0.5) * layout.cell - layout.centreX) / layout.radius;
    const y = ((row + 0.5) * layout.cell - layout.centreY) / layout.radius;
    return clamp01(currentPattern(x, y, seconds));
  };

  const draw = () => {
    const { cell } = layout;
    context.clearRect(0, 0, cols * cell, rows * cell);

    const drawCells = (colour, sizeOf) => {
      context.fillStyle = colour;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const size = sizeOf(row * cols + col);
          if (size === 0) continue;
          const inset = (cell - size) / 2;
          context.fillRect(col * cell + inset, row * cell + inset, size, size);
        }
      }
    };

    const sizeForLevel = (value) => {
      const level = Math.round(value * LEVELS);
      return level === 0 ? 0 : Math.round(((level + 0.5) / (LEVELS + 0.5)) * (cell - 2));
    };
    const isHot = (index) => heat[index] > HEAT_VISIBLE;

    drawCells(colours.rest, (i) => (isHot(i) || sizeForLevel(values[i]) ? 0 : 2));
    drawCells(colours.pattern, (i) => (isHot(i) ? 0 : sizeForLevel(values[i])));
    drawCells(colours.heat, (i) =>
      isHot(i) ? Math.max(4, sizeForLevel(Math.max(heat[i], values[i]))) : 0,
    );
  };

  const warm = (index, amount) => {
    heat[index] = Math.max(heat[index], amount);
  };

  const warmAround = (x, y) => {
    const centreCol = x / layout.cell - 0.5;
    const centreRow = y / layout.cell - 0.5;
    const firstRow = Math.max(0, Math.ceil(centreRow - HEAT_RADIUS));
    const lastRow = Math.min(rows - 1, Math.floor(centreRow + HEAT_RADIUS));
    const firstCol = Math.max(0, Math.ceil(centreCol - HEAT_RADIUS));
    const lastCol = Math.min(cols - 1, Math.floor(centreCol + HEAT_RADIUS));

    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstCol; col <= lastCol; col++) {
        const distance = Math.hypot(col - centreCol, row - centreRow);
        warm(row * cols + col, 1 - distance / HEAT_RADIUS);
      }
    }
  };

  // Pointer events arrive far apart on a fast flick, so the gap is walked or
  // the trail would break into separate blobs
  const warmAlongPath = () => {
    if (!pointer?.moved) return;
    const { fromX, fromY, x, y } = pointer;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / layout.cell));
    for (let i = 1; i <= steps; i++) {
      warmAround(fromX + ((x - fromX) * i) / steps, fromY + ((y - fromY) * i) / steps);
    }
    pointer = { fromX: x, fromY: y, x, y, moved: false };
  };

  const warmRipples = () => {
    ripples = ripples.filter((ripple) => seconds - ripple.startedAt < RIPPLE_LIFE_SECONDS);
    if (ripples.length === 0) return;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        ripples.forEach(({ x, y, startedAt }) => {
          const age = seconds - startedAt;
          const distance = Math.hypot(col + 0.5 - x / layout.cell, row + 0.5 - y / layout.cell);
          const offset = Math.abs(distance - age * RIPPLE_SPEED);
          if (offset < RIPPLE_WIDTH) warm(row * cols + col, 1 - age / RIPPLE_LIFE_SECONDS);
        });
      }
    }
  };

  const step = (deltaSeconds) => {
    seconds += deltaSeconds;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        const ease = 1 - Math.exp(-deltaSeconds * rates[index]);
        values[index] += (targetAt(col, row) - values[index]) * ease;
        heat[index] = Math.max(0, heat[index] - deltaSeconds * HEAT_DECAY_PER_SECOND);
      }
    }
    warmAlongPath();
    warmRipples();
    draw();
  };

  const drawStill = () => {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        values[row * cols + col] = targetAt(col, row);
      }
    }
    draw();
  };

  const resize = () => {
    const { innerWidth: width, innerHeight: height } = window;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

    layout = layoutFor(width, height);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    cols = Math.ceil(width / layout.cell);
    rows = Math.ceil(height / layout.cell);
    values = new Float32Array(cols * rows);
    heat = new Float32Array(cols * rows);
    rates = Float32Array.from(values, (_, i) => 4 + 14 * hash(i % cols, Math.floor(i / cols)));

    drawStill();
  };

  const loop = (now) => {
    frameId = requestAnimationFrame(loop);
    const elapsed = now - lastStepAt;
    if (elapsed < STEP_MS) return;
    lastStepAt = now;
    step(Math.min(elapsed / 1000, MAX_STEP_SECONDS));
  };

  const toCanvas = ({ clientX, clientY }) => {
    const { left, top } = canvas.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  };

  const onPointerMove = (event) => {
    const { x, y } = toCanvas(event);
    pointer = {
      fromX: pointer?.fromX ?? x,
      fromY: pointer?.fromY ?? y,
      x,
      y,
      moved: true,
    };
  };

  const onPointerDown = (event) => {
    ripples.push({ ...toCanvas(event), startedAt: seconds });
  };

  const onPointerLeave = () => {
    pointer = null;
  };

  resize();
  window.addEventListener("resize", resize);

  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    frameId = requestAnimationFrame(loop);
  }

  return {
    setPattern(nextPattern) {
      if (nextPattern === currentPattern) return;
      currentPattern = nextPattern;
      if (reducedMotion) drawStill();
    },
    destroy() {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    },
  };
};
