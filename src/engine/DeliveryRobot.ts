import * as THREE from 'three';
import { HOPPER_POS } from './cornfield';

export type RobotState = 'idle' | 'to_player' | 'to_hopper' | 'returning_shop';

export class DeliveryRobot {
  public readonly root = new THREE.Group();
  public state: RobotState = 'idle';
  public carryKg = 0;
  public tripsInCycle = 0;
  public shopDeliveries = 0;
  private carriedInCycleKg = 0;

  private cargoCornMesh!: THREE.Mesh;
  private beaconMesh!: THREE.Mesh;
  private wheels: THREE.Mesh[] = [];
  private pos = new THREE.Vector3(HOPPER_POS.x + 2.0, 0, HOPPER_POS.z - 0.5);
  private readonly hopperTarget = new THREE.Vector3(HOPPER_POS.x + 1.25, 0, HOPPER_POS.z + 1.2);
  private readonly shopTarget = new THREE.Vector3(HOPPER_POS.x + 1.6, 0, HOPPER_POS.z - 1.5);
  private readonly playerTarget = new THREE.Vector3();

  constructor() {
    this.buildMesh();
    this.root.position.copy(this.pos);
    this.root.visible = false;
  }

  private buildMesh() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.45,
      roughness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.65,
      roughness: 0.4,
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

    // Rugged rover chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.38, 1.05), bodyMat);
    chassis.position.y = 0.36;
    chassis.castShadow = true;
    this.root.add(chassis);

    // Sensor head & glowing cyan visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.42), darkMat);
    head.position.set(0, 0.68, 0.25);
    head.castShadow = true;
    this.root.add(head);

    const visor = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.12), visorMat);
    visor.position.set(0, 0.69, 0.465);
    this.root.add(visor);

    // Top blinking amber beacon
    this.beaconMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    this.beaconMesh.position.set(0, 0.87, 0.25);
    this.root.add(this.beaconMesh);

    // Rear open cargo bin
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.52), darkMat);
    bin.position.set(0, 0.62, -0.24);
    bin.castShadow = true;
    this.root.add(bin);

    // Golden corn load inside cargo bin
    this.cargoCornMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.22, 0.44),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.45,
        emissive: 0x854d0e,
        emissiveIntensity: 0.22,
      }),
    );
    this.cargoCornMesh.position.set(0, 0.72, -0.24);
    this.cargoCornMesh.visible = false;
    this.root.add(this.cargoCornMesh);

    // 4 treaded wheels
    const wheelGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelOffsets: [number, number][] = [
      [-0.45, 0.34],
      [0.45, 0.34],
      [-0.45, -0.34],
      [0.45, -0.34],
    ];
    for (const [wx, wz] of wheelOffsets) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.19, wz);
      w.castShadow = true;
      this.wheels.push(w);
      this.root.add(w);
    }
  }

  public reset() {
    this.state = 'idle';
    this.carryKg = 0;
    this.tripsInCycle = 0;
    this.shopDeliveries = 0;
    this.carriedInCycleKg = 0;
    this.pos.set(HOPPER_POS.x + 2.0, 0, HOPPER_POS.z - 0.5);
    this.root.position.copy(this.pos);
    this.root.visible = false;
  }

  public restoreState(
    state: RobotState,
    carryKg: number,
    tripsInCycle: number,
    shopDeliveries: number,
    carriedInCycleKg = carryKg,
  ) {
    this.state = state;
    this.carryKg = Math.max(0, carryKg);
    this.tripsInCycle = Math.max(0, Math.min(2, Math.floor(tripsInCycle)));
    this.shopDeliveries = Math.max(0, Math.floor(shopDeliveries));
    this.carriedInCycleKg = Math.max(0, carriedInCycleKg);
    if (this.state === 'idle' || this.state === 'returning_shop') {
      this.pos.copy(this.shopTarget);
    } else if (this.state === 'to_hopper') {
      this.pos.copy(this.hopperTarget);
    }
    this.root.position.copy(this.pos);
  }

  public getCarriedInCycleKg(): number {
    return this.carriedInCycleKg;
  }

  public dispose() {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => mats.add(m));
        } else if (obj.material) {
          mats.add(obj.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public getStateLabel(): string {
    switch (this.state) {
      case 'to_player':
        return `Heading to Sack (Trip ${this.tripsInCycle + 1}/2)`;
      case 'to_hopper':
        return `Hauling ${this.carryKg.toFixed(1)} kg to Mail`;
      case 'returning_shop':
        return 'Returning Item to Shop';
      default:
        return 'Standby at Shop';
    }
  }

  public update(
    dt: number,
    elapsed: number,
    opts: {
      enabled: boolean;
      speed: number;
      perTripCapacity: number;
      playerX: number;
      playerZ: number;
      bagKg: number;
      onPickupFromBag: (requestedKg: number) => number;
      onDeliverToHopper: (deliveredKg: number) => void;
      onCompleteShopReturn: () => void;
    },
  ) {
    this.root.visible = opts.enabled;
    if (!opts.enabled) return;

    this.playerTarget.set(opts.playerX, 0, opts.playerZ);

    // Pulse beacon
    const pulse = Math.sin(elapsed * 6) > 0 ? 0xfacc15 : 0xb45309;
    (this.beaconMesh.material as THREE.MeshBasicMaterial).color.setHex(pulse);

    // Update cargo corn fill mesh
    if (this.carryKg > 0.02) {
      this.cargoCornMesh.visible = true;
      const ratio = THREE.MathUtils.clamp(this.carryKg / Math.max(0.5, opts.perTripCapacity), 0.25, 1.15);
      this.cargoCornMesh.scale.set(1, ratio, 1);
      this.cargoCornMesh.position.y = 0.66 + ratio * 0.09;
    } else {
      this.cargoCornMesh.visible = false;
    }

    if (this.state === 'idle') {
      if (opts.bagKg >= 0.25) {
        this.state = 'to_player';
      } else if (this.pos.distanceTo(this.shopTarget) > 0.75) {
        // Walk back to standby dock at Shop
        const dx = this.shopTarget.x - this.pos.x;
        const dz = this.shopTarget.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, opts.speed * dt);
        const nx = dx / dist;
        const nz = dz / dist;
        this.pos.x += nx * step;
        this.pos.z += nz * step;
        this.root.position.set(this.pos.x, Math.sin(elapsed * 18) * 0.012, this.pos.z);
        this.root.rotation.y = Math.atan2(nx, nz);
        for (const w of this.wheels) {
          w.rotation.x += step * 5.2;
        }
      }
      return;
    }

    let dest = this.playerTarget;
    let arriveDist = 1.45;
    if (this.state === 'to_hopper') {
      dest = this.hopperTarget;
      arriveDist = 0.85;
    } else if (this.state === 'returning_shop') {
      dest = this.shopTarget;
      arriveDist = 0.65;
    }

    const dx = dest.x - this.pos.x;
    const dz = dest.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > arriveDist) {
      const step = Math.min(dist, opts.speed * dt);
      const nx = dx / dist;
      const nz = dz / dist;
      this.pos.x += nx * step;
      this.pos.z += nz * step;
      this.root.position.set(this.pos.x, Math.sin(elapsed * 18) * 0.012, this.pos.z);
      this.root.rotation.y = Math.atan2(nx, nz);
      for (const w of this.wheels) {
        w.rotation.x += step * 5.2;
      }
      return;
    }

    // Reached destination
    if (this.state === 'to_player') {
      const picked = opts.onPickupFromBag(opts.perTripCapacity);
      if (picked > 0.01) {
        this.carryKg = picked;
        this.carriedInCycleKg += picked;
        this.state = 'to_hopper';
      } else {
        this.tripsInCycle = 0;
        this.carriedInCycleKg = 0;
        this.state = 'idle';
      }
    } else if (this.state === 'to_hopper') {
      const delivered = this.carryKg;
      this.carryKg = 0;
      this.tripsInCycle += 1;
      opts.onDeliverToHopper(delivered);

      if (this.tripsInCycle >= 2) {
        this.state = 'returning_shop';
      } else if (opts.bagKg >= 0.15) {
        this.state = 'to_player';
      } else {
        this.tripsInCycle = 0;
        this.carriedInCycleKg = 0;
        this.state = 'idle';
      }
    } else if (this.state === 'returning_shop') {
      const hadMeaningfulCargo = this.carriedInCycleKg >= 0.15;
      this.tripsInCycle = 0;
      this.carriedInCycleKg = 0;
      if (hadMeaningfulCargo) {
        this.shopDeliveries += 1;
        opts.onCompleteShopReturn();
      }
      this.state = opts.bagKg >= 0.25 ? 'to_player' : 'idle';
    }
  }
}
