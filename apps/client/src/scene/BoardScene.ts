/**
 * 3D 보드 화면. 서버 상태를 "보여주기만" 한다 (규칙 판단은 하지 않음).
 * - applyState(): 서버 스냅샷에 맞춰 말을 즉시 배치 (애니메이션 중인 말은 제외)
 * - playRoll(): 주사위 연출 + 칸을 한 칸씩 뛰어가는 이동 연출
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getBoard, type BoardDef, type Player, type PublicGameState } from '@ulymposs/shared';
import type { AssetRegistry } from '../assets/AssetRegistry';
import { Tweens, easeOut } from './tween';

const TILE_SPACING = 1.1;
const HOP_MS = 260;

interface PieceView {
  obj: THREE.Object3D;
  tile: number;
  busy: boolean;
}

export class BoardScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private tweens = new Tweens();
  private board: BoardDef | null = null;
  private boardRoot = new THREE.Group();
  private pieces = new Map<string, PieceView>();
  private dice: THREE.Object3D;
  private center = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, private assets: AssetRegistry) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.background = new THREE.Color(0x1d1d2b);
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.45;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 25;

    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x404060, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(6, 12, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -8;
    sc.right = sc.top = 8;
    this.scene.add(sun);
    this.scene.add(this.boardRoot);

    this.dice = assets.create('dice.d6');
    this.dice.visible = false;
    this.scene.add(this.dice);

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(now: number): void {
    this.tweens.update(now);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private tileWorld(index: number): THREE.Vector3 {
    const t = this.board!.tiles[index]!;
    return new THREE.Vector3(t.grid.x * TILE_SPACING, 0.12, t.grid.z * TILE_SPACING);
  }

  /** 같은 칸에 여러 말이 있으면 겹치지 않게 살짝 벌린다. */
  private slotOffset(slot: number, count: number): THREE.Vector3 {
    if (count <= 1) return new THREE.Vector3();
    const a = (slot / count) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24);
  }

  private buildBoard(board: BoardDef): void {
    this.board = board;
    this.boardRoot.clear();
    let maxX = 0;
    let maxZ = 0;
    for (const t of board.tiles) {
      const tile = this.assets.create(t.kind === 'start' ? 'board.tile.start' : 'board.tile.normal');
      tile.position.set(t.grid.x * TILE_SPACING, 0, t.grid.z * TILE_SPACING);
      this.boardRoot.add(tile);
      maxX = Math.max(maxX, t.grid.x);
      maxZ = Math.max(maxZ, t.grid.z);
    }
    const base = this.assets.create('board.base');
    base.scale.set((maxX + 1.6) * TILE_SPACING, 1, (maxZ + 1.6) * TILE_SPACING);
    base.position.set((maxX * TILE_SPACING) / 2, 0, (maxZ * TILE_SPACING) / 2);
    this.boardRoot.add(base);

    this.center.set((maxX * TILE_SPACING) / 2, 0, (maxZ * TILE_SPACING) / 2);
    this.controls.target.copy(this.center);
    this.camera.position.set(this.center.x, 8.5, this.center.z + 8.5);
    this.dice.position.set(this.center.x, 0.3, this.center.z);
  }

  /** 서버 상태 반영. 애니메이션 중인 말은 연출이 끝난 뒤 맞춰진다. */
  applyState(state: PublicGameState): void {
    if (!this.board || this.board.id !== state.boardId) this.buildBoard(getBoard(state.boardId));

    const ids = new Set(state.players.map((p) => p.id));
    for (const [id, view] of this.pieces) {
      if (!ids.has(id)) {
        this.scene.remove(view.obj);
        this.pieces.delete(id);
      }
    }
    for (const p of state.players) {
      let view = this.pieces.get(p.id);
      if (!view) {
        view = { obj: this.assets.create('piece.default', { tint: p.color }), tile: p.position, busy: false };
        this.scene.add(view.obj);
        this.pieces.set(p.id, view);
      }
      view.obj.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        // 플레이어 색 머티리얼은 말마다 복제본이라 이것만 바꿔도 다른 말에 영향이 없다.
        if (m && !Array.isArray(m) && m.name === 'PlayerColor') {
          m.transparent = !p.connected;
          m.opacity = p.connected ? 1 : 0.35;
        }
      });
      if (!view.busy) view.tile = p.position;
    }
    this.layoutIdle(state.players);
  }

  private layoutIdle(players: Player[]): void {
    const byTile = new Map<number, string[]>();
    for (const p of players) {
      const v = this.pieces.get(p.id);
      if (!v) continue;
      const list = byTile.get(v.tile) ?? [];
      list.push(p.id);
      byTile.set(v.tile, list);
    }
    for (const [tile, list] of byTile) {
      list.forEach((id, slot) => {
        const v = this.pieces.get(id)!;
        if (v.busy) return;
        v.obj.position.copy(this.tileWorld(tile).add(this.slotOffset(slot, list.length)));
      });
    }
  }

  /** 주사위 굴림 연출. 끝나면 resolve. */
  async playDice(value: number): Promise<void> {
    const d = this.dice;
    d.visible = true;
    const spin = new THREE.Euler(Math.random() * 6 + 8, Math.random() * 6 + 8, Math.random() * 6 + 8);
    const target = DICE_FACE_UP[value]!;
    await this.tweens.run(
      900,
      (k) => {
        d.position.y = 0.3 + Math.sin(k * Math.PI) * 2.2;
        d.rotation.set(target.x + spin.x * (1 - k), target.y + spin.y * (1 - k), target.z + spin.z * (1 - k));
      },
      easeOut,
    );
    await this.tweens.run(450, () => {});
  }

  hideDice(): void {
    this.dice.visible = false;
  }

  /** 칸을 하나씩 깡충 뛰며 이동. */
  async playMove(playerId: string, path: number[]): Promise<void> {
    const v = this.pieces.get(playerId);
    if (!v) return;
    v.busy = true;
    for (const tile of path) {
      const from = v.obj.position.clone();
      const to = this.tileWorld(tile);
      await this.tweens.run(HOP_MS, (k) => {
        v.obj.position.lerpVectors(from, to, k);
        v.obj.position.y = to.y + Math.sin(k * Math.PI) * 0.45;
      });
      v.tile = tile;
    }
    v.busy = false;
  }

  relayout(players: Player[]): void {
    this.layoutIdle(players);
  }
}

/**
 * 각 눈이 위(+Y)를 향하게 하는 회전.
 * 임시 주사위 면 배치: +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5 (마주보는 면 합 7)
 */
const DICE_FACE_UP: Record<number, THREE.Euler> = {
  1: new THREE.Euler(0, 0, 0),
  2: new THREE.Euler(-Math.PI / 2, 0, 0),
  3: new THREE.Euler(0, 0, Math.PI / 2),
  4: new THREE.Euler(0, 0, -Math.PI / 2),
  5: new THREE.Euler(Math.PI / 2, 0, 0),
  6: new THREE.Euler(Math.PI, 0, 0),
};
