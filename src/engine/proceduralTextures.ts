import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createSoilTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [albedo, aCtx] = makeCanvas(size, size);
  const [bump, bCtx] = makeCanvas(size, size);

  aCtx.fillStyle = '#382516';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Plowed furrow bands matching corn row rhythm
  const bands = 14;
  const bandW = size / bands;
  for (let i = 0; i < bands; i++) {
    const x = i * bandW;
    const gradA = aCtx.createLinearGradient(x, 0, x + bandW, 0);
    gradA.addColorStop(0, '#27190e');
    gradA.addColorStop(0.25, '#3b2717');
    gradA.addColorStop(0.5, '#4e3520');
    gradA.addColorStop(0.75, '#3b2717');
    gradA.addColorStop(1, '#27190e');
    aCtx.fillStyle = gradA;
    aCtx.fillRect(x, 0, bandW, size);

    const gradB = bCtx.createLinearGradient(x, 0, x + bandW, 0);
    gradB.addColorStop(0, '#464646');
    gradB.addColorStop(0.5, '#dadada');
    gradB.addColorStop(1, '#464646');
    bCtx.fillStyle = gradB;
    bCtx.fillRect(x, 0, bandW, size);
  }

  // Organic loamy soil clumps & moisture patches
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 14;
    const g = aCtx.createRadialGradient(x, y, 0.5, x, y, r);
    const warm = Math.random() > 0.45;
    g.addColorStop(0, warm ? 'rgba(92, 64, 38, 0.25)' : 'rgba(26, 15, 8, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 0.5, x, y, r * 0.6);
    bg.addColorStop(0, warm ? 'rgba(210,210,210,0.22)' : 'rgba(50,50,50,0.22)');
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Dry field litter / straw stalks on soil
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    aCtx.save();
    aCtx.translate(x, y);
    aCtx.rotate(Math.random() * Math.PI);
    aCtx.fillStyle = 'rgba(186, 154, 84, 0.24)';
    aCtx.fillRect(-5, -0.7, 10, 1.4);
    aCtx.restore();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);

  return { map, bumpMap };
}

export function createCornStalkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 512);
  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0, '#6e7330'); // brownish-olive lower stalk
  grad.addColorStop(0.25, '#597d26');
  grad.addColorStop(0.75, '#72992c');
  grad.addColorStop(1, '#9ca63c'); // warm upper stem near tassel
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 512);

  // Vertical fibrous striations
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,220,0.07)' : 'rgba(20,40,10,0.1)';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Horizontal internode rings & pale sheath bands
  for (let y = 64; y < 512; y += 72) {
    ctx.fillStyle = 'rgba(215, 224, 155, 0.42)';
    ctx.fillRect(0, y - 3, 128, 6);
    ctx.fillStyle = 'rgba(42, 56, 16, 0.45)';
    ctx.fillRect(0, y + 3, 128, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCornLeafTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.clearRect(0, 0, 256, 512);

  // Realistic broad corn blade with subtle tapered silhouette
  ctx.beginPath();
  ctx.moveTo(128, 6); // pointed tip
  ctx.bezierCurveTo(210, 110, 240, 290, 196, 508);
  ctx.lineTo(60, 508);
  ctx.bezierCurveTo(16, 290, 46, 110, 128, 6);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c8b848'); // slightly sun-weathered golden tip
  grad.addColorStop(0.18, '#6fa022');
  grad.addColorStop(0.6, '#4d7c16');
  grad.addColorStop(0.95, '#3b6112');
  grad.addColorStop(1, '#4c6821');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Subtle organic blade shading across width
  const sideShade = ctx.createLinearGradient(0, 0, 256, 0);
  sideShade.addColorStop(0, 'rgba(30, 50, 8, 0.25)');
  sideShade.addColorStop(0.3, 'rgba(180, 220, 80, 0.08)');
  sideShade.addColorStop(0.5, 'rgba(220, 240, 130, 0.14)');
  sideShade.addColorStop(0.7, 'rgba(180, 220, 80, 0.08)');
  sideShade.addColorStop(1, 'rgba(30, 50, 8, 0.25)');
  ctx.fillStyle = sideShade;
  ctx.fillRect(0, 0, 256, 512);

  // Fine parallel longitudinal leaf veins
  ctx.strokeStyle = 'rgba(210, 236, 128, 0.22)';
  ctx.lineWidth = 1.6;
  for (let offset = -92; offset <= 92; offset += 7) {
    ctx.beginPath();
    ctx.moveTo(128, 8);
    ctx.bezierCurveTo(
      128 + offset * 1.15,
      160,
      128 + offset * 1.05,
      340,
      128 + offset * 0.7,
      512,
    );
    ctx.stroke();
  }

  // Prominent pale cream-green central midrib vein (signature real corn leaf feature)
  const ribGrad = ctx.createLinearGradient(120, 0, 136, 0);
  ribGrad.addColorStop(0, 'rgba(225, 242, 165, 0)');
  ribGrad.addColorStop(0.5, 'rgba(242, 250, 198, 0.85)');
  ribGrad.addColorStop(1, 'rgba(225, 242, 165, 0)');
  ctx.fillStyle = ribGrad;
  ctx.beginPath();
  ctx.moveTo(128, 16);
  ctx.lineTo(137, 512);
  ctx.lineTo(119, 512);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createCornCobTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  // Lower 60% = wrapped green-gold husk leaves, upper 40% = exposed plump golden kernels, very top = bronze corn silk!
  ctx.fillStyle = '#5c7c22';
  ctx.fillRect(0, 0, 256, 256);

  // Kernel rows (upper section y = 24 .. 135)
  ctx.fillStyle = '#854d0e';
  ctx.fillRect(0, 22, 256, 118);

  const cols = 16;
  const rows = 10;
  const cw = 256 / cols;
  const rh = 114 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw + (r % 2 === 0 ? 0 : cw * 0.25);
      const y = 24 + r * rh;
      const g = ctx.createRadialGradient(
        x + cw * 0.42,
        y + rh * 0.38,
        1,
        x + cw * 0.5,
        y + rh * 0.5,
        cw * 0.55,
      );
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.55, '#facc15');
      g.addColorStop(1, '#a16207');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + cw * 0.5, y + rh * 0.5, cw * 0.44, rh * 0.43, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fibrous green-tan husk leaves wrapping the lower half with jagged upper tips
  for (let h = 0; h < 6; h++) {
    const hx = h * 46;
    const hGrad = ctx.createLinearGradient(0, 110, 0, 256);
    hGrad.addColorStop(0, '#a3b349');
    hGrad.addColorStop(0.4, '#658c24');
    hGrad.addColorStop(1, '#3f5f16');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 10, 256);
    ctx.lineTo(hx + 22, 108 + (h % 2) * 18);
    ctx.lineTo(hx + 54, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Bronze-amber corn silk at very top (y = 0 .. 28)
  ctx.fillStyle = '#a16207';
  ctx.fillRect(0, 0, 256, 26);
  ctx.strokeStyle = '#d99b43';
  ctx.lineWidth = 2;
  for (let s = 0; s < 48; s++) {
    const sx = s * 5.5;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + (Math.random() - 0.5) * 8, 28);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createCorrugatedMetalTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [albedo, aCtx] = makeCanvas(256, 256);
  const [bump, bCtx] = makeCanvas(256, 256);

  for (let y = 0; y < 256; y++) {
    const wave = Math.sin((y / 256) * Math.PI * 2 * 14) * 0.5 + 0.5;
    const shade = Math.floor(175 + wave * 55);
    aCtx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    aCtx.fillRect(0, y, 256, 1);

    const bVal = Math.floor(60 + wave * 180);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, 256, 1);
  }

  // Vertical panel seams & rivets
  aCtx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
  aCtx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, 256);
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, bumpMap };
}

export function createBarnWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b261d';
  ctx.fillRect(0, 0, 256, 256);

  const planks = 8;
  const pw = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const tone = (i % 3) * 8 - 8;
    ctx.fillStyle = `rgb(${142 + tone}, ${38 + Math.floor(tone * 0.4)}, ${29 + Math.floor(tone * 0.3)})`;
    ctx.fillRect(x + 1, 0, pw - 2, 256);

    // Grain streaks
    ctx.fillStyle = 'rgba(40, 10, 8, 0.18)';
    for (let s = 0; s < 14; s++) {
      ctx.fillRect(x + 3 + Math.random() * (pw - 6), 0, 1.5, 256);
    }
    // Plank gap
    ctx.fillStyle = '#38100c';
    ctx.fillRect(x, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMeadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5f762e';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 24;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = Math.random();
    g.addColorStop(
      0,
      tone > 0.65
        ? 'rgba(148, 168, 62, 0.28)'
        : tone > 0.3
          ? 'rgba(72, 95, 32, 0.28)'
          : 'rgba(190, 168, 72, 0.2)',
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 245, 190, 1)');
  grad.addColorStop(0.35, 'rgba(250, 204, 21, 0.6)');
  grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ScaleDisplayBoard {
  public readonly texture: THREE.CanvasTexture;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor() {
    [this.canvas, this.ctx] = makeCanvas(512, 256);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.update(0, 1.0, 0);
  }

  public update(bagKg: number, pricePerKg: number, clearedPct: number) {
    const key = `${bagKg.toFixed(1)}_${pricePerKg.toFixed(2)}_${clearedPct.toFixed(1)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { ctx, canvas } = this;
    ctx.fillStyle = '#0c1210';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bezel
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('GRAIN WEIGH HOPPER', 28, 48);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 58px monospace';
    ctx.fillText(`${bagKg.toFixed(2)} kg`, 28, 122);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`RATE: $${pricePerKg.toFixed(2)}/kg`, 28, 178);

    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`LOT CLEARED: ${clearedPct.toFixed(1)}%`, 28, 220);

    this.texture.needsUpdate = true;
  }
}
