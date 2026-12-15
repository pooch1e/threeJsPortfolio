
import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  LineBasicNodeMaterial,
  LineSegments,
  PointsNodeMaterial,
  Sprite,
} from "three/webgpu";
import { instancedBufferAttribute } from "three/tsl";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { buildPointBands, sineOffset } from "../utils/pointHelpers";

const SPREAD = 10;

const buildPositions = (count, scale) => {
  const positions = new Float32Array(count * 3);
  const perlin = new ImprovedNoise();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const x = (Math.random() - 0.5) * SPREAD;
    const y = (Math.random() - 0.5) * SPREAD;
    const z = (Math.random() - 0.5) * SPREAD;

    positions[i3] = x + perlin.noise(x * scale, y * scale, z * scale);
    positions[i3 + 1] = y + perlin.noise(x * scale + 100, y * scale, z * scale);
    positions[i3 + 2] = z + perlin.noise(x * scale, y * scale + 100, z * scale);
  }

  return positions;
};

export const createPointCloud = ({ scene, audio, debug, params }) => {
  let bands = audio?.setBandCount(params.bandCount) ?? null;
  let positionAttribute;
  let originalPositions;
  let pointBands;
  let lineLinks;
  let lines;
  const debugFolders = [];

  const material = new PointsNodeMaterial({
    size: params.size,
    color: params.color,
  });

  // WebGPU only draws 1px points, so sized points have to be instanced sprites
  const points = new Sprite(material);
  points.frustumCulled = false;
  scene.add(points);

  const lineMaterial = new LineBasicNodeMaterial({
    color: params.lineColor,
    transparent: true,
    opacity: params.lineOpacity,
  });

  const isAudioDriven = () => Boolean(bands && audio?.isPlaying);

  const writeLinePositions = () => {
    const linePositions = lines.geometry.attributes.position.array;
    const pointPositions = positionAttribute.array;

    for (let i = 0; i < lineLinks.length; i++) {
      const from = lineLinks[i] * 3;
      const to = i * 3;

      linePositions[to] = pointPositions[from];
      linePositions[to + 1] = pointPositions[from + 1];
      linePositions[to + 2] = pointPositions[from + 2];
    }

    lines.geometry.attributes.position.needsUpdate = true;
  };

  const buildLines = () => {
    const { count, connectionsPerPoint } = params;

    if (lines) {
      scene.remove(lines);
      lines.geometry.dispose();
    }

    // the pair behind each segment is kept rather than only its coordinates,
    // so both ends can be rewritten from the live point buffer each frame —
    // otherwise the lines stay behind at the positions the points have left
    lineLinks = new Int32Array(count * connectionsPerPoint * 2);
    for (let i = 0; i < count * connectionsPerPoint; i++) {
      lineLinks[i * 2] = i % count;
      lineLinks[i * 2 + 1] = Math.floor(Math.random() * count);
    }

    const lineGeometry = new BufferGeometry();
    lineGeometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(lineLinks.length * 3), 3).setUsage(
        DynamicDrawUsage,
      ),
    );

    lines = new LineSegments(lineGeometry, lineMaterial);
    scene.add(lines);

    writeLinePositions();
  };

  // the rest positions every frame's displacement is measured from and the
  // band lookup it is read out of are both invalidated by a rebuild, so they
  // are always replaced together with the live positions
  const buildCloud = () => {
    const positions = buildPositions(params.count, params.scale);

    positionAttribute = new InstancedBufferAttribute(positions, 3).setUsage(
      DynamicDrawUsage,
    );
    originalPositions = new Float32Array(positions);
    pointBands = buildPointBands(positions, params.count, params.bandCount);

    material.positionNode = instancedBufferAttribute(positionAttribute);
    material.needsUpdate = true;
    points.count = params.count;

    buildLines();
  };

  const rebuildBands = () => {
    bands = audio?.setBandCount(params.bandCount) ?? null;
    pointBands = buildPointBands(
      positionAttribute.array,
      params.count,
      params.bandCount,
    );
  };

  const rewireLinks = (amount) => {
    const segments = lineLinks.length / 2;

    for (let i = 0; i < amount; i++) {
      const segment = Math.floor(Math.random() * segments);
      lineLinks[segment * 2 + 1] = Math.floor(Math.random() * params.count);
    }
  };

  const displacePoints = (time) => {
    const positions = positionAttribute.array;
    const { count, audioGain, sineAmplitude } = params;
    const audioDriven = isAudioDriven();
    const seconds = time.elapsedTime * 0.001;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const offset = audioDriven
        ? bands[pointBands[i]] * audioGain
        : sineOffset(seconds, i, sineAmplitude);

      positions[i3 + 1] = originalPositions[i3 + 1] + offset;
    }

    positionAttribute.needsUpdate = true;
  };

  const updateLinks = () => {
    if (!isAudioDriven()) {
      if (Math.random() < params.chanceToConnect) rewireLinks(1);
      return;
    }

    if (audio.triggers.beat?.fired) {
      rewireLinks(params.rewiresPerBeat);
    }
  };

  const setDebug = () => {
    if (!debug?.active) return;

    const pointsFolder = debug.ui.addFolder("Points");
    const audioFolder = debug.ui.addFolder("Points Audio");
    const linesFolder = debug.ui.addFolder("Lines");
    debugFolders.push(pointsFolder, audioFolder, linesFolder);

    pointsFolder
      .add(params, "count", 100, 50000, 100)
      .name("Count")
      .onChange(buildCloud);

    pointsFolder
      .add(params, "size", 0.01, 0.5, 0.01)
      .name("Size")
      .onChange(() => {
        material.size = params.size;
      });

    pointsFolder
      .addColor(params, "color")
      .name("Color")
      .onChange(() => material.color.set(params.color));

    pointsFolder
      .add(params, "scale", 0.01, 2, 0.01)
      .name("Noise Scale")
      .onChange(buildCloud);

    audioFolder
      .add(params, "bandCount", 4, 128, 1)
      .name("Band Count")
      .onChange(rebuildBands);

    audioFolder.add(params, "audioGain", 0, 20, 0.1).name("Audio Gain");

    audioFolder
      .add(params, "sineAmplitude", 0, 3, 0.05)
      .name("Sine Amplitude");

    audioFolder
      .add(params, "rewiresPerBeat", 0, 500, 1)
      .name("Rewires Per Beat");

    linesFolder
      .add(params, "connectionsPerPoint", 0, 10, 1)
      .name("Connections Per Point")
      .onChange(buildLines);

    linesFolder
      .add(params, "lineOpacity", 0, 1, 0.01)
      .name("Line Opacity")
      .onChange(() => {
        lineMaterial.opacity = params.lineOpacity;
      });

    linesFolder
      .addColor(params, "lineColor")
      .name("Line Color")
      .onChange(() => lineMaterial.color.set(params.lineColor));

    linesFolder
      .add(params, "chanceToConnect", 0, 1, 0.01)
      .name("Reconnect Speed (No Audio)");
  };

  buildCloud();
  setDebug();

  return {
    update(time) {
      if (!time) return;

      displacePoints(time);
      updateLinks();
      writeLinePositions();
    },
    destroy() {
      scene.remove(points);
      scene.remove(lines);
      material.dispose();
      lineMaterial.dispose();
      lines.geometry.dispose();
      debugFolders.forEach((folder) => folder.destroy());
    },
  };
};
