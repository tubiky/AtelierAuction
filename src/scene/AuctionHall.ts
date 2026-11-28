import * as THREE from 'three';
import { CANVAS_SIZES, FRAMES, type CanvasSizeId, type FrameId } from '../game/catalog';
import type { CollectorDef } from '../game/collectors';
import { buildCharacter, updateCharacter, type Character } from './characters';
import { curtain, planks, plaster, signTexture } from './textures';

function std(color: string, roughness = 0.7, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const PAINTING_POS = new THREE.Vector3(-0.2, 2.05, -2.35);
const SEATS: [number, number][] = [[-2.25, 0.9], [-0.75, 0.6], [0.75, 0.6], [2.25, 0.9]];

/** 경매장: 무대 위 그림, 경매사, 객석의 수집가 */
export class AuctionHall {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.05, 60);
  private readonly paintingGroup = new THREE.Group();
  private readonly paintingMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private readonly bidders = new Map<string, Character>();
  private readonly seatGroup = new THREE.Group();
  private readonly auctioneer: Character;
  private readonly spot: THREE.SpotLight;
  private gavelTimer = 0;
  private time = 0;
  private flashes: { light: THREE.PointLight; t: number }[] = [];
  private readonly flashLight: THREE.PointLight;

  constructor() {
    this.scene.background = new THREE.Color('#140d0b');
    this.scene.fog = new THREE.Fog('#140d0b', 9, 20);
    this.scene.add(new THREE.HemisphereLight('#ffe2c0', '#3a2018', 1.0));

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), std('#ffffff', 0.5, 0, { map: planks([92, 58, 38], 7, [4, 3.5]) }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 8), std('#6e1520', 0.95));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.005, 2.2);
    carpet.receiveShadow = true;
    this.scene.add(carpet);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), std('#ffffff', 0.9, 0, { map: plaster('#4a2a24', 4, [5, 2]) }));
    wall.position.set(0, 3.5, -4.2);
    this.scene.add(wall);
    for (const x of [-8, 8]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), wall.material);
      side.position.set(x, 3.5, 2.8);
      side.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(side);
    }

    // 무대와 커튼
    const stageMat = std('#3b2418', 0.5);
    this.scene.add(box(7.2, 0.45, 2.8, stageMat, 0, 0.225, -2.8));
    this.scene.add(box(7.3, 0.06, 0.08, std('#c99a2e', 0.35, 0.8), 0, 0.45, -1.4));
    const curtainTex = curtain();
    const curtainMat = std('#ffffff', 0.85, 0, { map: curtainTex, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), curtainMat);
    back.position.set(0, 2.75, -4.1);
    this.scene.add(back);
    for (const x of [-3.6, 3.6]) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 4.6, 16, 1, true), curtainMat);
      drape.position.set(x, 2.75, -3.6);
      drape.scale.z = 0.4;
      this.scene.add(drape);
    }
    const valance = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.2), std('#7d1621', 0.8));
    valance.position.set(0, 4.85, -3.9);
    this.scene.add(valance);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.48), new THREE.MeshBasicMaterial({ map: signTexture('아틀리에 옥션'), toneMapped: false }));
    sign.position.set(0, 3.7, -3.95);
    this.scene.add(sign);

    // 그림 이젤
    const easelMat = std('#2a1a12', 0.5);
    this.scene.add(box(0.06, 1.7, 0.06, easelMat, PAINTING_POS.x - 0.6, 1.25, PAINTING_POS.z - 0.12));
    this.scene.add(box(0.06, 1.7, 0.06, easelMat, PAINTING_POS.x + 0.6, 1.25, PAINTING_POS.z - 0.12));
    this.paintingGroup.position.copy(PAINTING_POS);
    this.scene.add(this.paintingGroup);

    this.spot = new THREE.SpotLight('#fff1d6', 34, 9, 0.36, 0.45, 1.6);
    this.spot.position.set(PAINTING_POS.x + 0.4, 5.2, PAINTING_POS.z + 2.6);
    this.spot.target.position.copy(PAINTING_POS);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.spot, this.spot.target);

    // 경매사 단상
    const podiumMat = std('#5a3522', 0.5);
    this.scene.add(box(0.9, 1.15, 0.6, podiumMat, 2.0, 0.45 + 0.575, -2.15));
    this.scene.add(box(1.0, 0.06, 0.7, std('#c99a2e', 0.35, 0.8), 2.0, 1.63, -2.15));
    this.auctioneer = buildCharacter({ body: '#1a1a1f', skin: '#efcfb2', hair: '#3b3b3b', accessory: 'glasses' }, 0);
    // 캐릭터 애니메이션이 group.position.y를 쓰므로 바깥 그룹으로 높이를 올림
    const auctioneerStand = new THREE.Group();
    auctioneerStand.position.set(2.0, 0.62, -2.6);
    auctioneerStand.rotation.y = -0.35;
    auctioneerStand.add(this.auctioneer.group);
    this.scene.add(auctioneerStand);
    const gavel = new THREE.Group();
    gavel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), std('#5a3522')));
    const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12), std('#6b4026'));
    headMesh.rotation.z = Math.PI / 2;
    headMesh.position.y = 0.14;
    gavel.add(headMesh);
    gavel.position.set(0, -0.38, 0.08);
    gavel.rotation.x = Math.PI / 2;
    this.auctioneer.arm.add(gavel);
    this.auctioneer.arm.children.slice(2, 4).forEach((c) => (c.visible = false)); // 패들 숨김
    this.auctioneer.arm.children.slice(4).forEach((c) => (c.visible = c === gavel));
    gavel.visible = true;

    // 객석 의자
    this.scene.add(this.seatGroup);
    for (const [x, z] of SEATS) {
      const chair = new THREE.Group();
      const red = std('#7a1a22', 0.8);
      const gold = std('#b48a3a', 0.4, 0.6);
      chair.add(box(0.55, 0.08, 0.5, red, 0, 0.46, 0));
      chair.add(box(0.55, 0.62, 0.08, red, 0, 0.78, -0.24 + 0.48));
      for (const [dx, dz] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) chair.add(box(0.04, 0.44, 0.04, gold, dx, 0.22, dz));
      chair.position.set(x, 0, z);
      chair.lookAt(PAINTING_POS.x * 0.4, 0, -4);
      chair.rotateY(Math.PI);
      this.seatGroup.add(chair);
    }

    // 샹들리에 조명
    for (const x of [-3, 3]) {
      const light = new THREE.PointLight('#ffcf8a', 22, 11, 2);
      light.position.set(x, 4.2, 1.5);
      this.scene.add(light);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), std('#fff3d6', 0.3, 0, { emissive: '#ffcf8a', emissiveIntensity: 2.5 }));
      bulb.position.copy(light.position);
      this.scene.add(bulb);
      this.scene.add(box(0.02, 1.6, 0.02, std('#c99a2e', 0.4, 0.8), x, 5.1, 1.5));
    }
    this.flashLight = new THREE.PointLight('#ffffff', 0, 6, 2);
    this.flashLight.position.set(PAINTING_POS.x, 2.4, -0.8);
    this.scene.add(this.flashLight);

    this.camera.position.set(0.1, 2.75, 4.3);
    this.camera.lookAt(0, 1.6, -1.6);
  }

  setPainting(texture: THREE.Texture, sizeId: CanvasSizeId, frameId: FrameId): void {
    this.paintingGroup.clear();
    const size = CANVAS_SIZES.find((s) => s.id === sizeId)!;
    const frame = FRAMES.find((f) => f.id === frameId)!;
    // 경매장에서는 조금 크게 보여 줌
    const k = 1.75;
    const w = size.width * k;
    const h = size.height * k;
    this.paintingMat.map = texture;
    this.paintingMat.needsUpdate = true;
    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.paintingMat);
    art.position.z = 0.03;
    art.receiveShadow = true;
    this.paintingGroup.add(art);
    const back = box(w + 0.02, h + 0.02, 0.04, std('#d9cfbd', 0.9), 0, 0, 0);
    this.paintingGroup.add(back);

    const border = frameId === 'none' ? 0 : frameId === 'modern' ? 0.035 : frameId === 'wood' ? 0.08 : 0.13;
    if (border > 0) {
      const metal = frameId === 'modern' ? 0.9 : frameId === 'gold' ? 0.85 : 0;
      const m = std(frame.color, frameId === 'wood' ? 0.6 : 0.3, metal);
      const depth = frameId === 'gold' ? 0.1 : 0.07;
      const add = (bw: number, bh: number, x: number, y: number) => this.paintingGroup.add(box(bw, bh, depth, m, x, y, 0.04));
      add(w + border * 2, border, 0, h / 2 + border / 2);
      add(w + border * 2, border, 0, -h / 2 - border / 2);
      add(border, h, -w / 2 - border / 2, 0);
      add(border, h, w / 2 + border / 2, 0);
      if (frameId === 'gold') {
        const inner = std('#8a6418', 0.4, 0.8);
        const t = 0.025;
        this.paintingGroup.add(box(w + t * 2, t, 0.03, inner, 0, h / 2 + t / 2, 0.06));
        this.paintingGroup.add(box(w + t * 2, t, 0.03, inner, 0, -h / 2 - t / 2, 0.06));
        this.paintingGroup.add(box(t, h, 0.03, inner, -w / 2 - t / 2, 0, 0.06));
        this.paintingGroup.add(box(t, h, 0.03, inner, w / 2 + t / 2, 0, 0.06));
      }
    }
    // 이젤 받침
    this.paintingGroup.add(box(w + 0.3, 0.05, 0.16, std('#2a1a12', 0.5), 0, -h / 2 - border - 0.03, 0.06));
  }

  setBidders(collectors: CollectorDef[]): void {
    for (const c of this.bidders.values()) this.scene.remove(c.group);
    this.bidders.clear();
    collectors.forEach((def, i) => {
      const seat = SEATS[i % SEATS.length];
      const ch = buildCharacter(def.look, i + 1);
      ch.group.position.set(seat[0], 0, seat[1]);
      ch.group.lookAt(PAINTING_POS.x * 0.4, 0, -4);
      this.scene.add(ch.group);
      this.bidders.set(def.id, ch);
    });
  }

  bid(id: string): void {
    const c = this.bidders.get(id);
    if (!c) return;
    c.raiseTarget = 1;
    c.slumpTarget = 0;
    window.setTimeout(() => {
      c.raiseTarget = 0;
    }, 700);
    this.auctioneer.raiseTarget = 0.35;
    window.setTimeout(() => (this.auctioneer.raiseTarget = 0), 260);
  }

  drop(id: string): void {
    const c = this.bidders.get(id);
    if (c) c.slumpTarget = 1;
  }

  sold(id: string | null): void {
    this.gavelTimer = 0.0001;
    for (const [bid, c] of this.bidders) {
      if (bid === id) {
        c.hop = 1;
        c.slumpTarget = 0;
        c.raiseTarget = 1;
        window.setTimeout(() => (c.raiseTarget = 0), 1400);
      } else {
        c.slumpTarget = id ? 0.7 : 1;
      }
    }
    if (id) this.flashes.push({ light: this.flashLight, t: 0 });
  }

  resetMoods(): void {
    for (const c of this.bidders.values()) {
      c.raiseTarget = 0;
      c.slumpTarget = 0;
      c.hop = 0;
    }
  }

  headScreen(id: string, width: number, height: number): { x: number; y: number } | null {
    const c = this.bidders.get(id);
    if (!c) return null;
    const p = c.head.getWorldPosition(new THREE.Vector3());
    p.y += 0.42;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  }

  paintingScreen(width: number, height: number): { x: number; y: number } {
    const p = PAINTING_POS.clone();
    p.y -= 0.9;
    p.project(this.camera);
    return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
  }

  fit(width: number, height: number): void {
    this.camera.aspect = width / height;
    // 세로 화면에서는 시야를 넓혀 객석과 그림이 다 들어오게
    this.camera.fov = this.camera.aspect < 1 ? 72 : this.camera.aspect < 1.4 ? 58 : 48;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    this.time += dt;
    for (const c of this.bidders.values()) updateCharacter(c, dt, this.time);
    if (this.gavelTimer > 0) {
      this.gavelTimer += dt;
      const t = this.gavelTimer;
      // 망치를 두 번 내리침
      this.auctioneer.raiseTarget = t < 0.25 ? 0.9 : t < 0.4 ? 0.1 : t < 0.65 ? 0.9 : t < 0.8 ? 0.05 : 0;
      if (t > 1.2) this.gavelTimer = 0;
    }
    updateCharacter(this.auctioneer, dt, this.time);
    for (const f of this.flashes) {
      f.t += dt;
      f.light.intensity = Math.max(0, 30 * (1 - f.t / 0.5)) * (Math.sin(f.t * 40) > 0 ? 1 : 0.3);
    }
    this.flashes = this.flashes.filter((f) => f.t < 0.6);
    this.spot.intensity = 34 + Math.sin(this.time * 1.7) * 1.5;
  }
}
