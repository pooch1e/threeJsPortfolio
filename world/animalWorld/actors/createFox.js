import { AnimationMixer } from "three";
import { disposeScene } from "../../utils/disposeScene";

export const createFox = ({ scene, resources, debug}) => {
  let debugFolder;
  let animationMixer;

  const resource = resources.items.foxModel;

  const model = resource.scene;
  model.scale.set(0.02, 0.02, 0.02);
  model.position.x = -2.25;
  scene.add(model);

  // animation
  let animations = {};

  animations.play = (name) => {
    const newAction = animations.actions[name];
    const oldAction = animations.actions.current;

    newAction.reset();
    newAction.play();
    newAction.crossFadeFrom(oldAction, 1);

    animations.actions.current = newAction;
  };

  animationMixer = new AnimationMixer(model);

  animations.actions = {};
  animations.actions.idle = animationMixer.clipAction(resource.animations[0]);
  animations.actions.walking = animationMixer.clipAction(
    resource.animations[1],
  );
  animations.actions.running = animationMixer.clipAction(
    resource.animations[2],
  );

  animations.actions.current = animations.actions.idle;
  animations.actions.current.play();

  // debug ui
  if (debug.active) {
    debugFolder = debug.ui.addFolder("fox");
    const debugObject = {
      playIdle: () => {
        animations.play("idle");
      },
      playWalking: () => {
        animations.play("walking");
      },
      playRunning: () => {
        animations.play("running");
      },
    };

    debugFolder.add(debugObject, "playIdle");
    debugFolder.add(debugObject, "playWalking");
    debugFolder.add(debugObject, "playRunning");
  }

  return {
    update(time) {
      if (animationMixer) {
        animationMixer.update(time.deltaTime * 0.001);
      }
    },
    destroy() {
      scene.remove(model)
      disposeScene(model)
    }
  };
};
