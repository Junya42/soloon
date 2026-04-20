import {
  Group,
  AnimationMixer,
  AnimationAction,
  AnimationClip,
  Quaternion,
  Vector3,
  LoopRepeat,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Color,
} from "three";

const _dummy = new Object3D();
const _vec3 = new Vector3();
const _quat = new Quaternion();

export class Player {
  public mesh: Group;
  public mixer: AnimationMixer;
  public actions: Map<string, AnimationAction> = new Map();
  public currentAction: AnimationAction | null = null;

  private targetQuaternion = new Quaternion();
  private materials: MeshStandardMaterial[] = [];

  constructor(scene: Group, animations: AnimationClip[]) {
    this.mesh = scene;
    this.targetQuaternion.copy(this.mesh.quaternion);

    this.mesh.traverse((child) => {
      if ((child as Mesh).isMesh) {
        const m = child as Mesh;
        m.castShadow = false;
        m.receiveShadow = false;

        // CLone materials to allow diff colors per players
        if (m.material) {
          m.material = (m.material as MeshStandardMaterial).clone();
          this.materials.push(m.material as MeshStandardMaterial);
        }
      }
    });

    this.mixer = new AnimationMixer(this.mesh);

    const requiredAnims = [
      "Idle",
      "Reload",
      "Shoot",
      "Reload_end",
      "Uncrouch",
      "Crouch",
      "Die",
    ];

    for (const animName of requiredAnims) {
      const clip = animations.find((c) => c.name === animName);
      if (clip) {
        this.actions.set(animName, this.mixer.clipAction(clip));
      }
    }

    this.playAnimation("Idle");
  }

  playAnimation(name: string, loop: boolean = true) {
    const action = this.actions.get(name);
    if (!action || this.currentAction === action) return;

    if (this.currentAction) {
      this.currentAction.fadeOut(0.2);
    }

    action.reset().fadeIn(0.2).play();
    action.loop = loop ? LoopRepeat : LoopOnce;
    action.clampWhenFinished = !loop;

    this.currentAction = action;
  }

  update(delta: number) {
    this.mixer.update(delta);

    if (!this.mesh.quaternion.equals(this.targetQuaternion)) {
      this.mesh.quaternion.slerp(this.targetQuaternion, delta * 5);
    }
  }

  setPixelColor(color: Color) {
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].color.set(color);
    }
  }

  setTransform(
    position?: [number, number, number],
    rotation?: [number, number, number],
    scale?: [number, number, number],
  ) {
    if (position) this.mesh.position.set(position[0], position[1], position[2]);

    if (rotation) {
      this.mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
      this.targetQuaternion.setFromEuler(this.mesh.rotation);
    }

    if (scale) this.mesh.scale.set(scale[0], scale[1], scale[2]);
  }

  lookAt(x: number, z: number) {
    this.mesh.getWorldPosition(_vec3);

    _dummy.position.copy(_vec3);
    _dummy.lookAt(x, _vec3.y, z);

    if (this.mesh.parent) {
      this.mesh.parent.getWorldQuaternion(_quat);
      this.targetQuaternion.copy(_quat.invert().multiply(_dummy.quaternion));
    } else {
      this.targetQuaternion.copy(_dummy.quaternion);
    }
  }
}
