import * as THREE from 'three';
import type { Look } from '../game/collectors';
import { paddleTexture } from './textures';

export interface Character {
  group: THREE.Group;
  head: THREE.Object3D;
  arm: THREE.Group;
  body: THREE.Mesh;
  /** 0~1 패들 들기 진행 */
  raise: number;
  raiseTarget: number;
  hop: number;
  slump: number;
  slumpTarget: number;
  phase: number;
}

function mat(color: string, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

/** 앉아 있는 로우폴리 수집가 */
export function buildCharacter(look: Look, paddleNumber: number): Character {
  const group = new THREE.Group();
  const bodyMat = mat(look.body, 0.7);
  const skin = mat(look.skin, 0.55);
  const hair = mat(look.hair, 0.8);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.42), mat('#2b2b30', 0.8));
  legs.position.set(0, 0.5, 0.12);
  group.add(legs);
  const shins = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.46, 0.12), legs.material);
  shins.position.set(0, 0.24, 0.3);
  group.add(shins);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.62, 14), bodyMat);
  body.position.y = 0.86;
  body.castShadow = true;
  group.add(body);

  const headPivot = new THREE.Group();
  headPivot.position.y = 1.32;
  group.add(headPivot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), skin);
  head.castShadow = true;
  headPivot.add(head);
  const eyeMat = mat('#1a1a1a', 0.3);
  for (const x of [-0.06, 0.06]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeMat);
    eye.position.set(x, 0.02, 0.155);
    headPivot.add(eye);
  }
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.178, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hair);
  hairCap.rotation.x = -0.25;
  headPivot.add(hairCap);

  addAccessory(headPivot, look);

  // 패들을 드는 오른팔
  const arm = new THREE.Group();
  arm.position.set(0.2, 1.06, 0);
  group.add(arm);
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8), bodyMat);
  upper.position.y = -0.17;
  arm.add(upper);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), skin);
  hand.position.y = -0.38;
  arm.add(hand);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), mat('#6b4a2c'));
  stick.position.set(0, -0.38 + 0.15, 0.05);
  arm.add(stick);
  const paddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 24),
    new THREE.MeshStandardMaterial({ map: paddleTexture(paddleNumber, look.body), side: THREE.DoubleSide, roughness: 0.6 }),
  );
  paddle.position.set(0, -0.38 + 0.36, 0.06);
  arm.add(paddle);
  arm.rotation.x = 0.35;

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8), bodyMat);
  leftArm.position.set(-0.2, 0.9, 0.06);
  leftArm.rotation.x = -0.5;
  group.add(leftArm);

  return { group, head: headPivot, arm, body, raise: 0, raiseTarget: 0, hop: 0, slump: 0, slumpTarget: 0, phase: Math.random() * 6 };
}

function addAccessory(head: THREE.Group, look: Look): void {
  const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    head.add(mesh);
  };
  switch (look.accessory) {
    case 'sailor': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 18), mat('#fbfbf8')), 0, 0.15, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 18), mat('#1c2c69')), 0, 0.2, 0);
      break;
    }
    case 'beret': {
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), mat('#2a1a1a'));
      beret.rotation.z = 0.35;
      add(beret, 0.03, 0.08, 0);
      break;
    }
    case 'bun':
      add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), mat(look.hair, 0.8)), 0, 0.17, -0.08);
      break;
    case 'propeller': {
      add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), mat('#e0423a')), 0, 0.02, 0);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.04), mat('#2f62c9'));
      blade.name = 'propeller';
      add(blade, 0, 0.2, 0);
      break;
    }
    case 'tophat': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20), mat('#111')), 0, 0.13, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 20), mat('#111')), 0, 0.27, 0);
      const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 18), mat('#d4a52a', 0.3, 0.9));
      add(monocle, 0.06, 0.02, 0.165);
      break;
    }
    case 'glasses':
    case 'shades': {
      const dark = look.accessory === 'shades';
      for (const x of [-0.06, 0.06]) {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 18), mat('#222', 0.3, 0.4));
        add(lens, x, 0.02, 0.163);
        if (dark) add(new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), mat('#0a0a0a', 0.2, 0.3)), x, 0.02, 0.165);
      }
      if (dark) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.02), mat('#d4a52a', 0.3, 0.8)), 0, -0.32, 0.16);
      break;
    }
    case 'flower': {
      const colors = ['#f3a5c0', '#f3c530', '#fbfaf5', '#b7a2e0'];
      for (let i = 0; i < 7; i += 1) {
        const a = -Math.PI * 0.9 + (i / 6) * Math.PI * 0.8;
        add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(colors[i % colors.length])), Math.cos(a) * 0.15, 0.12, Math.sin(a) * -0.15 + 0.02);
      }
      break;
    }
    case 'mask': {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.04), mat('#0b0b0b', 0.3)), 0, 0.02, 0.15);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), mat('#0b0b0b')), 0, 0.13, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.18, 20), mat('#0b0b0b')), 0, 0.22, 0);
      break;
    }
  }
}

export function updateCharacter(c: Character, dt: number, time: number): void {
  c.raise += (c.raiseTarget - c.raise) * Math.min(1, dt * 12);
  c.slump += (c.slumpTarget - c.slump) * Math.min(1, dt * 4);
  c.arm.rotation.x = 0.35 - c.raise * 2.9;
  c.arm.rotation.z = c.raise * 0.25;
  if (c.hop > 0) c.hop = Math.max(0, c.hop - dt * 1.6);
  const hopY = Math.sin(c.hop * Math.PI * 3) * 0.12 * c.hop;
  c.group.position.y = Math.max(0, hopY);
  c.head.rotation.x = c.slump * 0.45 + Math.sin(time * 1.3 + c.phase) * 0.03;
  c.body.rotation.x = c.slump * 0.15;
  const prop = c.head.getObjectByName('propeller');
  if (prop) prop.rotation.y += dt * (4 + c.raise * 20);
}
