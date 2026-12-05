import * as THREE from 'three';

export interface CrowFlockInstance {
  x: number;
  z: number;
  hp: number;
  group: THREE.Group;
  birds: THREE.Group[];
  ring: THREE.Mesh;
}

export class CrowFlockManager {
  public readonly root = new THREE.Group();
  public flocks: CrowFlockInstance[] = [];
  private spawnTimer = 26;

  public reset() {
    for (const f of this.flocks) {
      this.disposeFlock(f);
      this.root.remove(f.group);
    }
    this.flocks.length = 0;
    this.spawnTimer = 26;
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      active: boolean;
      outerHalf: number;
      playerX: number;
      playerZ: number;
      playerHarvesting: boolean;
      playerReach: number;
      onScatterFlock: (x: number, z: number) => void;
      onFlockSpawned: () => void;
    },
  ) {
    if (!opts.active) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.flocks.length < 2) {
      this.spawnTimer = 32;
      const maxC = Math.max(10, opts.outerHalf - 4);
      const angle = elapsed * 1.7 + this.flocks.length * 2.1;
      const r = Math.min(maxC, 12 + (maxC - 10) * 0.55);
      const fx = Math.cos(angle) * r;
      const fz = Math.sin(angle) * r;
      if (Math.hypot(fx - opts.playerX, fz - opts.playerZ) > 7) {
        this.spawnFlock(fx, fz);
        opts.onFlockSpawned();
      }
    }

    for (let i = this.flocks.length - 1; i >= 0; i--) {
      const f = this.flocks[i];
      for (let b = 0; b < f.birds.length; b++) {
        const bird = f.birds[b];
        const a = elapsed * 3.8 + b * 2.09;
        bird.position.set(Math.cos(a) * 1.35, 1.45 + Math.sin(a * 2) * 0.28, Math.sin(a) * 1.35);
        bird.rotation.y = -a;
        const wingL = bird.children[1];
        const wingR = bird.children[2];
        if (wingL && wingR) {
          const flap = Math.sin(elapsed * 16 + b) * 0.65;
          wingL.rotation.z = flap;
          wingR.rotation.z = -flap;
        }
      }
      const rMat = f.ring.material as THREE.MeshBasicMaterial;
      rMat.opacity = 0.45 + Math.sin(elapsed * 6) * 0.2;

      const dist = Math.hypot(opts.playerX - f.x, opts.playerZ - f.z);
      const scatterRange = opts.playerHarvesting ? opts.playerReach + 1.8 : 2.8;
      if (dist <= scatterRange) {
        f.hp -= dt * (opts.playerHarvesting ? 5.0 : 2.5);
        if (f.hp <= 0) {
          this.disposeFlock(f);
          this.root.remove(f.group);
          this.flocks.splice(i, 1);
          opts.onScatterFlock(f.x, f.z);
        }
      }
    }
  }

  private spawnFlock(x: number, z: number) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const birds: THREE.Group[] = [];

    for (let b = 0; b < 3; b++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.42), bodyMat);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.22), bodyMat);
      wingL.position.set(-0.28, 0.04, 0);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.22), bodyMat);
      wingR.position.set(0.28, 0.04, 0);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.02, 0.27);
      bird.add(body, wingL, wingR, beak);
      group.add(bird);
      birds.push(bird);
    }

    const ringGeo = new THREE.RingGeometry(1.75, 2.05, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.position.y = 0.08;
    group.add(ring);

    this.root.add(group);
    this.flocks.push({ x, z, hp: 0.45, group, birds, ring });
  }

  private disposeFlock(f: CrowFlockInstance) {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    f.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        if (o.geometry) geos.add(o.geometry);
        if (Array.isArray(o.material)) o.material.forEach((m) => mats.add(m));
        else if (o.material) mats.add(o.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public dispose() {
    this.reset();
  }
}
