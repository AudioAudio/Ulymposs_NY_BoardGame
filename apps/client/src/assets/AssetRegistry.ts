/**
 * 에셋 로딩 경로.
 *
 * 게임 코드는 항상 "에셋 키"(예: 'piece.default')로만 3D 오브젝트를 요청한다.
 * - public/assets/manifest.json 에 키 → glTF(.glb) 경로가 있으면 그 모델을 로드해 복제해 준다.
 * - 없거나 로드에 실패하면 아래 PRIMITIVES 의 임시 도형을 쓴다.
 * 그래서 아트 팀이 Blender 에서 .glb 를 뽑아 manifest 에 등록하면 코드 수정 없이 교체된다.
 *
 * 규칙(아트 팀과의 약속)은 docs/ASSETS.md 참고.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type AssetKey = 'board.tile.start' | 'board.tile.normal' | 'board.base' | 'piece.default' | 'dice.d6';

interface ManifestEntry {
  url: string | null;
  /** 모델 크기 보정 (기본 1) */
  scale?: number;
}
interface Manifest {
  version: number;
  assets: Partial<Record<AssetKey, ManifestEntry>>;
}

export interface CreateOptions {
  /** 플레이어 색. 이름이 'PlayerColor' 인 머티리얼(또는 임시 도형 전체)에 적용된다. */
  tint?: number;
}

/** 모든 임시 도형은 1칸 = 1 유닛 기준, 바닥이 y=0 에 오도록 만든다. */
const PRIMITIVES: Record<AssetKey, () => THREE.Object3D> = {
  'board.tile.start': () => tileMesh(0xf1c453),
  'board.tile.normal': () => tileMesh(0xe8e2d4),
  'board.base': () => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.2, 1),
      new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 }),
    );
    m.position.y = -0.1;
    m.receiveShadow = true;
    return wrap(m);
  },
  'piece.default': () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    mat.name = 'PlayerColor';
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.42, 20), mat);
    body.position.y = 0.21;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), mat);
    head.position.y = 0.52;
    for (const m of [body, head]) m.castShadow = true;
    return wrap(body, head);
  },
  'dice.d6': () => {
    const mats = [3, 4, 1, 6, 2, 5].map((n) => new THREE.MeshStandardMaterial({ map: pipTexture(n) }));
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), mats);
    m.castShadow = true;
    return wrap(m);
  },
};

function wrap(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

function tileMesh(color: number): THREE.Object3D {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.12, 0.92),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
  );
  m.position.y = 0.06;
  m.receiveShadow = true;
  return wrap(m);
}

function pipTexture(n: number): THREE.Texture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fafafa';
  g.fillRect(0, 0, size, size);
  g.fillStyle = n === 1 ? '#d62828' : '#222';
  const p: Record<number, [number, number][]> = {
    1: [[2, 2]],
    2: [[1, 1], [3, 3]],
    3: [[1, 1], [2, 2], [3, 3]],
    4: [[1, 1], [3, 1], [1, 3], [3, 3]],
    5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]],
    6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]],
  };
  for (const [x, y] of p[n]!) {
    g.beginPath();
    g.arc((x * size) / 4, (y * size) / 4, n === 1 ? 18 : 12, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AssetRegistry {
  private loaded = new Map<AssetKey, THREE.Object3D>();
  private scales = new Map<AssetKey, number>();

  /** manifest 를 읽고 등록된 glTF 를 모두 미리 로드한다. 실패한 항목은 경고 후 임시 도형으로 대체. */
  async preload(manifestUrl = '/assets/manifest.json'): Promise<void> {
    let manifest: Manifest;
    try {
      manifest = await (await fetch(manifestUrl)).json();
    } catch (e) {
      console.warn('[assets] manifest 를 읽지 못해 임시 도형만 사용합니다', e);
      return;
    }
    const loader = new GLTFLoader();
    const jobs = Object.entries(manifest.assets).map(async ([key, entry]) => {
      if (!entry?.url) return;
      try {
        const gltf = await loader.loadAsync(entry.url);
        this.loaded.set(key as AssetKey, gltf.scene);
        this.scales.set(key as AssetKey, entry.scale ?? 1);
      } catch (e) {
        console.warn(`[assets] ${key} (${entry.url}) 로드 실패, 임시 도형 사용`, e);
      }
    });
    await Promise.all(jobs);
  }

  isCustom(key: AssetKey): boolean {
    return this.loaded.has(key);
  }

  create(key: AssetKey, opts: CreateOptions = {}): THREE.Object3D {
    const src = this.loaded.get(key);
    let obj: THREE.Object3D;
    if (src) {
      obj = skeletonClone(src);
      obj.scale.multiplyScalar(this.scales.get(key) ?? 1);
      obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
    } else {
      obj = PRIMITIVES[key]();
    }
    if (opts.tint !== undefined) applyTint(obj, opts.tint);
    return obj;
  }
}

/** 'PlayerColor' 머티리얼만 복제해서 색을 바꾼다 (원본 공유 머티리얼은 건드리지 않음). */
function applyTint(root: THREE.Object3D, color: number): void {
  const cache = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material) => {
      if (m.name !== 'PlayerColor') return m;
      let c = cache.get(m);
      if (!c) {
        c = m.clone();
        (c as THREE.MeshStandardMaterial).color?.setHex(color);
        cache.set(m, c);
      }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}
