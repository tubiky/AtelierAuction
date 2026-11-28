import * as THREE from 'three';
import { CANVAS_SIZES, COLORS, type CanvasSizeId } from '../game/catalog';
import { planks, plaster, sky } from './textures';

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

const CANVAS_CENTER = new THREE.Vector3(0, 1.45, 0);

/** 작업실: 이젤 정면 카메라, 그림은 이젤 캔버스(텍스처)에 직접 */
export class Studio {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
  readonly canvasMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly jars = new THREE.Group();
  private readonly easelTop: THREE.Mesh;
  private readonly ledge: THREE.Mesh;
  private sizeId: CanvasSizeId = 'S';
  /** 화면 오른쪽 UI 폭을 피해 캔버스가 보이는 영역 비율 */
  viewInsets = { left: 0, right: 0, top: 0, bottom: 0 };
  private time = 0;
  private readonly dust: THREE.Points;

  constructor(paintTexture: THREE.Texture) {
    this.scene.background = new THREE.Color('#2a2520');
    this.scene.fog = new THREE.Fog('#2a2520', 8, 16);

    this.scene.add(new THREE.HemisphereLight('#fff3df', '#5a4632', 1.1));
    const sun = new THREE.DirectionalLight('#fff1d2', 2.4);
    sun.position.set(-3, 4.5, 3.5);
    sun.target.position.set(0, 1, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -4;
    sun.shadow.camera.right = 4;
    sun.shadow.camera.top = 4;
    sun.shadow.camera.bottom = -2;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun, sun.target);
    const fill = new THREE.PointLight('#ffd9a8', 6, 6, 2);
    fill.position.set(1.2, 2.4, 2.4);
    this.scene.add(fill);

    // 바닥, 벽, 창문
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), std('#ffffff', 0.65, 0, { map: planks([150, 108, 70], 3, [3, 2.4]) }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    const wallMat = std('#ffffff', 0.95, 0, { map: plaster('#e6dccb', 9, [4, 2]) });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), wallMat);
    back.position.set(0, 2, -1.6);
    back.receiveShadow = true;
    this.scene.add(back);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), wallMat);
    side.position.set(-3.2, 2, 2.4);
    side.rotation.y = Math.PI / 2;
    side.receiveShadow = true;
    this.scene.add(side);

    const windowFrame = std('#f4efe6', 0.6);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), new THREE.MeshBasicMaterial({ map: sky(), toneMapped: false }));
    win.position.set(-3.19, 2.0, 1.0);
    win.rotation.y = Math.PI / 2;
    this.scene.add(win);
    this.scene.add(box(0.08, 1.7, 0.08, windowFrame, -3.16, 2.0, 0.27));
    this.scene.add(box(0.08, 1.7, 0.08, windowFrame, -3.16, 2.0, 1.73));
    this.scene.add(box(0.08, 0.08, 1.5, windowFrame, -3.16, 2.83, 1.0));
    this.scene.add(box(0.14, 0.06, 1.6, windowFrame, -3.12, 1.17, 1.0));
    this.scene.add(box(0.06, 1.6, 0.04, windowFrame, -3.16, 2.0, 1.0));

    // 벽의 액자들 (지나간 작품 느낌)
    const frames = [[-2.1, 2.6, 0.5, 0.4, '#c98a4a'], [2.3, 2.5, 0.7, 0.5, '#5f7f9a'], [2.9, 1.8, 0.35, 0.45, '#9a4f5f']] as const;
    for (const [x, y, w, h, c] of frames) {
      this.scene.add(box(w + 0.06, h + 0.06, 0.03, std('#6b4a2c', 0.5), x, y, -1.585));
      const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(c, 0.9));
      art.position.set(x, y, -1.565);
      this.scene.add(art);
    }

    // 이젤
    const wood = std('#8a5d36', 0.55);
    const legGeo = new THREE.BoxGeometry(0.05, 2.1, 0.05);
    const legL = new THREE.Mesh(legGeo, wood);
    legL.position.set(-0.45, 1.0, -0.12);
    legL.rotation.z = -0.12;
    const legR = legL.clone();
    legR.position.x = 0.45;
    legR.rotation.z = 0.12;
    const legB = new THREE.Mesh(legGeo, wood);
    legB.position.set(0, 1.0, -0.55);
    legB.rotation.x = -0.35;
    for (const l of [legL, legR, legB]) {
      l.castShadow = true;
      this.scene.add(l);
    }
    this.ledge = box(1.3, 0.05, 0.12, wood, 0, 1.0, 0.02);
    this.scene.add(this.ledge);
    this.easelTop = box(0.12, 0.08, 0.06, wood, 0, 1.95, -0.03);
    this.scene.add(this.easelTop);

    // 캔버스 (그림 텍스처)
    this.canvasMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: paintTexture, roughness: 0.85 }),
    );
    this.canvasMesh.position.copy(CANVAS_CENTER);
    this.canvasMesh.position.z = 0.04;
    this.canvasMesh.receiveShadow = true;
    this.scene.add(this.canvasMesh);
    const backing = box(1, 1, 0.035, std('#d9cfbd', 0.9), 0, CANVAS_CENTER.y, 0.02);
    backing.name = 'backing';
    this.scene.add(backing);

    // 물감 테이블
    const table = std('#6b4a2c', 0.6);
    this.scene.add(box(1.1, 0.05, 0.6, table, 1.55, 0.78, 0.35));
    for (const [dx, dz] of [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]]) {
      this.scene.add(box(0.05, 0.76, 0.05, table, 1.55 + dx, 0.38, 0.35 + dz));
    }
    this.jars.position.set(1.55, 0.805, 0.35);
    this.scene.add(this.jars);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.16, 16), std('#d6d2c8', 0.4));
    cup.position.set(1.95, 0.88, 0.5);
    this.scene.add(cup);
    for (let i = 0; i < 4; i += 1) {
      const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 6), std('#c9a46a', 0.5));
      brush.position.set(1.95 + (i - 1.5) * 0.015, 1.02, 0.5);
      brush.rotation.z = (i - 1.5) * 0.12;
      this.scene.add(brush);
    }

    // 화분
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.32, 16), std('#b8653d', 0.7));
    pot.position.set(-2.2, 0.16, -0.9);
    pot.castShadow = true;
    this.scene.add(pot);
    for (let i = 0; i < 9; i += 1) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), std(i % 2 ? '#4f8a43' : '#3f7a38', 0.8));
      const a = (i / 9) * Math.PI * 2;
      leaf.scale.set(0.7, 1.4, 0.4);
      leaf.position.set(-2.2 + Math.cos(a) * 0.14, 0.55 + (i % 3) * 0.12, -0.9 + Math.sin(a) * 0.14);
      leaf.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
      leaf.castShadow = true;
      this.scene.add(leaf);
    }

    // 창으로 들어오는 먼지
    const dustGeo = new THREE.BufferGeometry();
    const pts = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      pts[i * 3] = -3 + Math.random() * 3;
      pts[i * 3 + 1] = 0.5 + Math.random() * 2.5;
      pts[i * 3 + 2] = -0.5 + Math.random() * 3;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#fff4d6', size: 0.012, transparent: true, opacity: 0.55 }));
    this.scene.add(this.dust);

    this.setCanvasSize('S');
  }

  setCanvasSize(id: CanvasSizeId): void {
    this.sizeId = id;
    const size = CANVAS_SIZES.find((s) => s.id === id)!;
    this.canvasMesh.scale.set(size.width, size.height, 1);
    const backing = this.scene.getObjectByName('backing')!;
    backing.scale.set(size.width + 0.03, size.height + 0.03, 1);
    const bottom = CANVAS_CENTER.y - size.height / 2;
    this.ledge.position.y = bottom - 0.03;
    this.easelTop.position.y = CANVAS_CENTER.y + size.height / 2 + 0.03;
  }

  setJars(colorIds: string[]): void {
    this.jars.clear();
    colorIds.forEach((id, i) => {
      const color = COLORS.find((c) => c.id === id);
      if (!color) return;
      const col = i % 6;
      const row = Math.floor(i / 6);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 12), new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.15, transparent: true, opacity: 0.55 }));
      const paint = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.045, 12), new THREE.MeshStandardMaterial({ color: color.hex, roughness: 0.4, metalness: color.precious ? 0.8 : 0 }));
      jar.position.set(-0.4 + col * 0.1, 0.035, -0.18 + row * 0.11);
      paint.position.copy(jar.position).setY(0.024);
      this.jars.add(jar, paint);
    });
  }

  /** 캔버스가 UI를 피해 화면 가운데에 크게 보이도록 카메라 맞춤 */
  fit(viewW: number, viewH: number): void {
    const size = CANVAS_SIZES.find((s) => s.id === this.sizeId)!;
    const usableW = Math.max(100, viewW - this.viewInsets.left - this.viewInsets.right);
    const usableH = Math.max(100, viewH - this.viewInsets.top - this.viewInsets.bottom);
    this.camera.aspect = viewW / viewH;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    // 캔버스가 사용 가능한 영역의 90%를 채우도록
    const fracH = size.height * 1.45; // 이젤과 작업실이 조금 보이도록 여유
    const neededH = fracH * (viewH / usableH);
    const neededW = (size.width * 1.4) * (viewW / usableW) / this.camera.aspect;
    const visibleH = Math.max(neededH, neededW);
    const dist = visibleH / 2 / Math.tan(vFov / 2);
    // 화면 중심을 사용 영역 중심으로 옮기기
    const offsetXpx = (this.viewInsets.left - this.viewInsets.right) / 2;
    const offsetYpx = (this.viewInsets.top - this.viewInsets.bottom) / 2;
    const worldPerPx = visibleH / viewH;
    const cx = CANVAS_CENTER.x - offsetXpx * worldPerPx;
    const cy = CANVAS_CENTER.y + offsetYpx * worldPerPx;
    this.camera.position.set(cx, cy, 0.04 + dist);
    this.camera.lookAt(cx, cy, 0.04);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    this.time += dt;
    this.dust.rotation.y = Math.sin(this.time * 0.05) * 0.05;
    this.dust.position.y = Math.sin(this.time * 0.3) * 0.03;
  }
}
