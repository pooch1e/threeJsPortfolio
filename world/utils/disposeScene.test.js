/**
 * Tests for disposeScene: what it frees, and the shared sprite geometry it leaves alone.
 */
import { describe, it, expect, vi } from "vitest";
import { Scene, Mesh, BoxGeometry, MeshStandardMaterial, ShaderMaterial, Sprite, Texture } from "three";

import { disposeScene } from "./disposeScene";

describe("disposeScene", () => {
  it("disposes geometry, material, and material textures", () => {
    const scene = new Scene();
    const texture = new Texture();
    const material = new MeshStandardMaterial({ map: texture });
    const geometry = new BoxGeometry();
    scene.add(new Mesh(geometry, material));

    const geometrySpy = vi.spyOn(geometry, "dispose");
    const materialSpy = vi.spyOn(material, "dispose");
    const textureSpy = vi.spyOn(texture, "dispose");

    disposeScene(scene);

    expect(geometrySpy).toHaveBeenCalled();
    expect(materialSpy).toHaveBeenCalled();
    expect(textureSpy).toHaveBeenCalled();
  });

  it("disposes textures held in shader uniforms, alone or in arrays", () => {
    const scene = new Scene();
    const textures = [new Texture(), new Texture()];
    const spies = textures.map((texture) => vi.spyOn(texture, "dispose"));
    const uniforms = { uMap: { value: textures[0] }, uMaps: { value: [textures[1]] }, uTime: { value: 0 } };
    scene.add(new Mesh(new BoxGeometry(), new ShaderMaterial({ uniforms })));

    disposeScene(scene);

    spies.forEach((spy) => expect(spy).toHaveBeenCalled());
  });

  it("disposes the background, and keeps the geometry all sprites share", () => {
    const scene = new Scene();
    const sprite = new Sprite();
    scene.background = new Texture();
    scene.add(sprite);
    const backgroundSpy = vi.spyOn(scene.background, "dispose");
    const geometrySpy = vi.spyOn(sprite.geometry, "dispose");

    disposeScene(scene);

    expect(backgroundSpy).toHaveBeenCalled();
    expect(geometrySpy).not.toHaveBeenCalled();
  });
});
