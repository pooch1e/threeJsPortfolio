/**
 * Tests for createPortalModel: the GLB on disk honours the mesh names and
 * attributes the code relies on, and the materials it arrives with are
 * replaced and freed.
 */
import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { Group, Mesh, MeshStandardMaterial, PlaneGeometry, Scene, Texture } from "three";

import { sources } from "../../sources/sources.js";
import { createPortalModel } from "./createPortalModel";

const MESH_NAMES = ["baked", "lampGlass", "portalSurface"];
const GLB_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

const readGltf = (path) => {
  const file = readFileSync(path);
  const jsonStart = GLB_HEADER_BYTES + CHUNK_HEADER_BYTES;
  const jsonLength = file.readUInt32LE(GLB_HEADER_BYTES);
  return JSON.parse(file.subarray(jsonStart, jsonStart + jsonLength).toString());
};

const createModel = () => {
  const model = new Group();
  MESH_NAMES.forEach((name) => {
    const mesh = new Mesh(new PlaneGeometry(), new MeshStandardMaterial());
    mesh.name = name;
    model.add(mesh);
  });
  model.getObjectByName("baked").material.map = new Texture();
  return model;
};

const params = { innerColor: "#f80", rimColor: "#fff", lampColor: "#ff8" };

describe("portalScene.glb", () => {
  const { path } = sources.find(({ name }) => name === "portalModel");
  const gltf = readGltf(`public${path}`);
  const attributesOf = (name) => {
    const { mesh } = gltf.nodes.find((node) => node.name === name);
    return Object.keys(gltf.meshes[mesh].primitives[0].attributes);
  };

  it("holds exactly the meshes the scene looks up", () => {
    expect(gltf.nodes.map(({ name }) => name).sort()).toEqual(MESH_NAMES);
  });

  it("gives the baked mesh one UV set and an embedded texture", () => {
    expect(attributesOf("baked")).toEqual(["POSITION", "TEXCOORD_0"]);
    expect(gltf.images).toHaveLength(1);
  });

  it("gives the portal surface its position and rim-distance UVs", () => {
    expect(attributesOf("portalSurface")).toEqual(["POSITION", "TEXCOORD_0", "TEXCOORD_1"]);
  });
});

describe("createPortalModel", () => {
  it("swaps every loaded material, keeping the baked texture", () => {
    const scene = new Scene();
    const model = createModel();
    const loaded = model.children.map(({ material }) => material);
    const disposals = loaded.map((material) => vi.spyOn(material, "dispose"));
    const map = loaded[0].map;

    createPortalModel({ scene, resources: { items: { portalModel: { scene: model } } }, params });

    expect(scene.children).toContain(model);
    expect(model.getObjectByName("baked").material.map).toBe(map);
    model.children.forEach(({ material }, index) => expect(material).not.toBe(loaded[index]));
    disposals.forEach((dispose) => expect(dispose).toHaveBeenCalledOnce());
  });

  it("leaves the scene and frees the texture on destroy", () => {
    const scene = new Scene();
    const model = createModel();
    const disposeMap = vi.spyOn(model.getObjectByName("baked").material.map, "dispose");

    const actor = createPortalModel({
      scene,
      resources: { items: { portalModel: { scene: model } } },
      params,
    });
    actor.destroy();

    expect(scene.children).toHaveLength(0);
    expect(disposeMap).toHaveBeenCalled();
  });

  it("survives a model that failed to load", () => {
    const actor = createPortalModel({
      scene: new Scene(),
      resources: { items: { portalModel: null } },
      params,
    });

    expect(() => {
      actor.update({ elapsedTime: 0 });
      actor.destroy();
    }).not.toThrow();
  });
});
