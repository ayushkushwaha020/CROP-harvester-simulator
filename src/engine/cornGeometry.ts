import * as THREE from 'three';

export interface CornWindUniforms {
  uTime: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
}

/**
 * Lightweight jointed corn stalk (~60 triangles) spanning y = 0 .. 1.0.
 */
export function buildCornStalkGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.088, 0.0),
    new THREE.Vector2(0.056, 0.1),
    new THREE.Vector2(0.062, 0.34),
    new THREE.Vector2(0.048, 0.38),
    new THREE.Vector2(0.046, 0.66),
    new THREE.Vector2(0.036, 0.7),
    new THREE.Vector2(0.022, 1.0),
  ];
  return new THREE.LatheGeometry(profile, 6);
}

/**
 * Builds 6 broad, arched corn leaves tapering cleanly to zero width at tips
 * (no alphaTest discard needed -> preserves Early-Z GPU performance).
 */
export function buildCornLeafCanopyGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const leafCount = 6;
  const segments = 3;

  for (let l = 0; l < leafCount; l++) {
    const yaw = l * 2.39996 + (l % 2) * 0.2;
    const tHeight = l / (leafCount - 1);
    const baseHeight = 0.18 + tHeight * 0.68;
    const bladeLength = 0.84 - tHeight * 0.24;
    const baseWidth = 0.24 - tHeight * 0.05;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const baseVertex = positions.length / 3;

    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const radial = 0.03 + t * bladeLength;
      const archY = baseHeight + Math.sin(t * Math.PI * 0.82) * 0.22 - Math.pow(t, 2.0) * 0.3;
      // Taper cleanly to a sharp leaf point at t = 1
      const halfW = baseWidth * (1 - t) * (0.6 + 0.4 * Math.sin(t * Math.PI * 0.65));

      const rx = -sinY * halfW;
      const rz = cosY * halfW;
      const cx = cosY * radial;
      const cz = sinY * radial;

      positions.push(cx - rx, archY + 0.012, cz - rz);
      positions.push(cx, archY, cz);
      positions.push(cx + rx, archY + 0.012, cz + rz);

      normals.push(cosY * 0.2, 0.96, sinY * 0.2);
      normals.push(cosY * 0.2, 0.98, sinY * 0.2);
      normals.push(cosY * 0.2, 0.96, sinY * 0.2);

      uvs.push(0.15, 1 - t);
      uvs.push(0.5, 1 - t);
      uvs.push(0.85, 1 - t);

      const ao = 0.58 + Math.min(1, baseHeight) * 0.42;
      const rCol = ao * (0.92 + t * 0.24);
      const gCol = ao * (0.98 + t * 0.12);
      const bCol = ao * (0.76 - t * 0.1);
      colors.push(rCol, gCol, bCol, rCol, gCol, bCol, rCol, gCol, bCol);
    }

    for (let s = 0; s < segments; s++) {
      const row0 = baseVertex + s * 3;
      const row1 = row0 + 3;
      indices.push(row0, row0 + 1, row1);
      indices.push(row0 + 1, row1 + 1, row1);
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
 * Lightweight husked corn ears + 3-spike tassel panicle (~70 tris).
 */
export function buildCornCobsAndTasselGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const earProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.052, 0.09),
    new THREE.Vector2(0.048, 0.2),
    new THREE.Vector2(0.01, 0.29),
  ];

  const cob1 = new THREE.LatheGeometry(earProfile, 6);
  cob1.rotateZ(-0.46);
  cob1.rotateY(0.5);
  cob1.translate(0.035, 0.45, 0.02);
  parts.push(cob1);

  const cob2 = new THREE.LatheGeometry(earProfile, 6);
  cob2.scale(0.92, 0.92, 0.92);
  cob2.rotateZ(0.48);
  cob2.rotateY(-0.65);
  cob2.translate(-0.035, 0.58, -0.02);
  parts.push(cob2);

  const centralSpike = new THREE.ConeGeometry(0.022, 0.24, 5);
  centralSpike.translate(0, 1.1, 0);
  parts.push(centralSpike);

  for (let b = 0; b < 3; b++) {
    const branch = new THREE.ConeGeometry(0.015, 0.18, 4);
    branch.translate(0, 0.09, 0);
    branch.rotateZ(0.6);
    branch.rotateY((b / 3) * Math.PI * 2 + 0.3);
    branch.translate(0, 0.98, 0);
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
 * Fast GPU wind & player-parting shader in begin_vertex (zero matrix inversions!).
 * Applying offset in transformed space preserves shadow maps and skips stubble shear.
 */
export function injectCornWindShader(
  material: THREE.Material,
  uniforms: CornWindUniforms,
) {
  material.customProgramCacheKey = () => 'corn-wind-v2';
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
        `vec3 transformed = vec3( position );
        #ifdef USE_INSTANCING
          float scaleX = length(instanceMatrix[0].xyz);
          float scaleY = length(instanceMatrix[1].xyz);
          float alive = smoothstep(0.18, 0.38, scaleY);
          if (scaleX > 0.002 && alive > 0.001) {
            vec3 instCenter = instanceMatrix[3].xyz;
            float bend = clamp(position.y, 0.0, 1.2);
            bend = bend * bend * alive;
            float gust = sin(uTime * 1.8 + instCenter.x * 0.25 + instCenter.z * 0.2) * 0.08;
            vec2 away = instCenter.xz - uPlayerPos.xz;
            float distSq = dot(away, away);
            vec2 push = (distSq < 2.25 && distSq > 0.001)
              ? normalize(away) * (1.5 - sqrt(distSq)) * 0.32
              : vec2(0.0);
            vec3 worldOffset = vec3(0.84 * gust + push.x, 0.0, 0.54 * gust + push.y) * bend;
            vec3 axisX = instanceMatrix[0].xyz;
            vec3 axisZ = instanceMatrix[2].xyz;
            transformed.x += dot(worldOffset, axisX) / max(0.0001, dot(axisX, axisX));
            transformed.z += dot(worldOffset, axisZ) / max(0.0001, dot(axisZ, axisZ));
          }
        #endif`,
      );
  };
}
