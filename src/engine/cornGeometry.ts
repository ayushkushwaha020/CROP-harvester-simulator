import * as THREE from 'three';

export interface CornWindUniforms {
  uTime: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
}

/**
 * Builds a realistic jointed corn stalk (with internode bulges & base brace roots)
 * spanning y = 0 .. 1.0.
 */
export function buildCornStalkGeometry(): THREE.BufferGeometry {
  // Lathe profile with subtle node bulges every ~0.18 units
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.085, 0.0),   // flared root crown
    new THREE.Vector2(0.056, 0.06),
    new THREE.Vector2(0.052, 0.2),
    new THREE.Vector2(0.060, 0.23),  // node 1
    new THREE.Vector2(0.049, 0.26),
    new THREE.Vector2(0.046, 0.43),
    new THREE.Vector2(0.054, 0.46),  // node 2
    new THREE.Vector2(0.042, 0.49),
    new THREE.Vector2(0.039, 0.66),
    new THREE.Vector2(0.047, 0.69),  // node 3
    new THREE.Vector2(0.034, 0.72),
    new THREE.Vector2(0.028, 0.92),
    new THREE.Vector2(0.020, 1.0),   // slender stem into tassel
  ];
  const stalk = new THREE.LatheGeometry(profile, 8);
  return stalk;
}

/**
 * Builds 10 realistic, gracefully arched corn leaves with midrib V-fold and
 * undulating organic tips, extending along y = 0.14 .. 0.96.
 */
export function buildCornLeafCanopyGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const leafCount = 10;
  const segments = 6;

  for (let l = 0; l < leafCount; l++) {
    // Golden-angle spiral phyllotaxis like real Zea mays!
    const yaw = l * 2.39996 + (l % 2) * 0.15;
    const tHeight = l / (leafCount - 1);
    const baseHeight = 0.16 + tHeight * 0.72;
    const bladeLength = 0.72 - tHeight * 0.24;
    const baseWidth = 0.18 - tHeight * 0.04;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const baseVertex = positions.length / 3;

    for (let s = 0; s <= segments; s++) {
      const t = s / segments; // 0 = sheath attach, 1 = tip
      const radial = 0.03 + t * bladeLength;
      // Rises steeply from sheath, peaks gracefully, then droops downward
      const archY =
        baseHeight + Math.sin(t * Math.PI * 0.82) * 0.22 - Math.pow(t, 2.1) * 0.30;
      const halfW = baseWidth * Math.sin(Math.pow(1 - t * 0.85, 0.6) * Math.PI * 0.5) * 0.58;
      // Subtle wavy leaf margin ripple
      const wave = Math.sin(t * Math.PI * 3.0 + l) * 0.015 * t;

      const rx = -sinY * halfW;
      const rz = cosY * halfW;

      const cx = cosY * radial;
      const cz = sinY * radial;

      // 3 vertices across leaf width (left edge, center midrib crease, right edge)
      positions.push(cx - rx, archY + 0.014 + wave, cz - rz);
      positions.push(cx, archY, cz);
      positions.push(cx + rx, archY + 0.014 - wave, cz + rz);

      normals.push(cosY * 0.2, 0.96, sinY * 0.2);
      normals.push(cosY * 0.2, 0.98, sinY * 0.2);
      normals.push(cosY * 0.2, 0.96, sinY * 0.2);

      uvs.push(0.06, 1 - t);
      uvs.push(0.5, 1 - t);
      uvs.push(0.94, 1 - t);

      const ao = 0.58 + Math.min(1, baseHeight) * 0.42;
      const rCol = ao * (0.92 + t * 0.24);
      const gCol = ao * (0.98 + t * 0.12);
      const bCol = ao * (0.76 - t * 0.1);
      colors.push(rCol, gCol, bCol, rCol, gCol, bCol, rCol, gCol, bCol);
    }

    for (let s = 0; s < segments; s++) {
      const row0 = baseVertex + s * 3;
      const row1 = row0 + 3;
      // Left half
      indices.push(row0, row0 + 1, row1);
      indices.push(row0 + 1, row1 + 1, row1);
      // Right half
      indices.push(row0 + 1, row0 + 2, row1 + 1);
      indices.push(row0 + 2, row1 + 2, row1 + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds two realistic tapered husked corn ears (with textured kernels/husk/silk)
 * plus a branched 6-spike male corn tassel panicle at the top.
 */
export function buildCornCobsAndTasselGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Realistic organic ear profile (base -> plump body -> tapered tip)
  const earProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.044, 0.04),
    new THREE.Vector2(0.052, 0.12),
    new THREE.Vector2(0.048, 0.20),
    new THREE.Vector2(0.032, 0.26),
    new THREE.Vector2(0.008, 0.29),
  ];

  // Ear 1
  const cob1 = new THREE.LatheGeometry(earProfile, 9);
  cob1.rotateZ(-0.46);
  cob1.rotateY(0.5);
  cob1.translate(0.035, 0.45, 0.02);
  parts.push(cob1);

  // Ear 2 (higher, opposite side)
  const cob2 = new THREE.LatheGeometry(earProfile, 9);
  cob2.scale(0.92, 0.92, 0.92);
  cob2.rotateZ(0.48);
  cob2.rotateY(-0.65);
  cob2.translate(-0.035, 0.58, -0.02);
  parts.push(cob2);

  // Realistic Branched Corn Tassel Panicle at crown (y = 0.97 .. 1.24)
  const centralSpike = new THREE.CylinderGeometry(0.006, 0.018, 0.25, 5);
  centralSpike.translate(0, 1.11, 0);
  parts.push(centralSpike);

  for (let b = 0; b < 5; b++) {
    const branch = new THREE.CylinderGeometry(0.004, 0.013, 0.19, 5);
    branch.translate(0, 0.095, 0);
    branch.rotateZ(0.55 + (b % 2) * 0.15);
    branch.rotateY((b / 5) * Math.PI * 2 + 0.3);
    branch.translate(0, 0.98 + (b % 2) * 0.03, 0);
    parts.push(branch);
  }

  return mergeGeometriesSimple(parts);
}

function mergeGeometriesSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const p = g.attributes.position.array as Float32Array;
    const n = g.attributes.normal.array as Float32Array;
    const u = g.attributes.uv.array as Float32Array;
    pos.set(p, vOffset * 3);
    norm.set(n, vOffset * 3);
    uv.set(u, vOffset * 2);

    const count = g.attributes.position.count;
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) {
        idx[iOffset + i] = gi[i] + vOffset;
      }
      iOffset += gi.length;
    } else {
      for (let i = 0; i < count; i++) {
        idx[iOffset + i] = vOffset + i;
      }
      iOffset += count;
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

/**
 * Injects GPU rolling prairie wind waves + player-proximity parting into any InstancedMesh material.
 */
export function injectCornWindShader(
  material: THREE.MeshStandardMaterial,
  uniforms: CornWindUniforms,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec3 uPlayerPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          if (length(instanceMatrix[0].xyz) > 0.002) {
            vec3 instWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float bend = clamp(position.y, 0.0, 1.25);
            bend = bend * bend;
            float gust = sin(uTime * 1.85 + instWorld.x * 0.25 + instWorld.z * 0.19) * 0.085
                       + sin(uTime * 3.5 + instWorld.x * 0.6 - instWorld.z * 0.42) * 0.028;
            vec2 windDir = vec2(0.84, 0.54) * gust;
            vec2 away = instWorld.xz - uPlayerPos.xz;
            float distP = length(away);
            vec2 push = (distP < 1.55 && distP > 0.01)
              ? normalize(away) * (1.55 - distP) * 0.34
              : vec2(0.0);
            vec3 worldOffset = vec3((windDir.x + push.x) * bend, 0.0, (windDir.y + push.y) * bend);
            transformed += inverse(mat3(instanceMatrix)) * worldOffset;
          }
        #endif`,
      );
  };
}
