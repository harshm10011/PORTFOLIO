import * as THREE from "three";

// Seeded deterministic PRNG for reproducible textures
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size) {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
}

// Convert grayscale height canvas into tangent-space normal DataTexture (glTF +Y up, linear)
function heightToNormalTexture(heightData, size, strength, maxAniso) {
  const data = new Uint8Array(size * size * 4);
  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightData[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = dy; // +Y tangent normal
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function finalizeColorTex(canvas, maxAniso, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildWood(size, maxAniso) {
  const rng = mulberry32(101);
  const cMap = makeCanvas(size);
  const cRough = makeCanvas(size);
  const ctx = cMap.getContext("2d");
  const rctx = cRough.getContext("2d");
  const height = new Float32Array(size * size);

  ctx.fillStyle = "#5a3222";
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#828282";
  rctx.fillRect(0, 0, size, size);

  // Subtle plank bands + organic fibers
  const planks = 4;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (rng() - 0.5) * 18;
    ctx.fillStyle = `rgb(${92 + shade}, ${50 + shade * 0.6}, ${34 + shade * 0.45})`;
    ctx.fillRect(0, p * ph, size, ph);
    // Grain streaks
    for (let i = 0; i < 420; i++) {
      const y = p * ph + rng() * ph;
      const alpha = 0.04 + rng() * 0.14;
      ctx.strokeStyle = rng() > 0.5 ? `rgba(28,12,8,${alpha})` : `rgba(148,88,58,${alpha * 0.65})`;
      ctx.lineWidth = 1 + rng() * 2.5;
      ctx.beginPath();
      const wave = (rng() - 0.5) * 8;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
      ctx.stroke();

      const next = Math.max(0, Math.min(255, Math.round(136 + rng() * 34)));
      rctx.strokeStyle = `rgb(${next},${next},${next})`;
      rctx.lineWidth = 1.5;
      rctx.beginPath();
      rctx.moveTo(0, y);
      rctx.lineTo(size, y);
      rctx.stroke();
    }
    // Subtle plank groove seam
    ctx.fillStyle = "rgba(18,8,6,0.34)";
    ctx.fillRect(0, p * ph, size, 3);
    rctx.fillStyle = "#b8b8b8";
    rctx.fillRect(0, p * ph, size, 4);
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    height[i] = (img[i * 4] * 0.4 + img[i * 4 + 1] * 0.4 + img[i * 4 + 2] * 0.2) / 255;
  }

  return {
    map: finalizeColorTex(cMap, maxAniso, 2, 2, true),
    roughnessMap: finalizeColorTex(cRough, maxAniso, 2, 2, false),
    normalMap: heightToNormalTexture(height, size, 0.72, maxAniso),
  };
}

function buildPlaster(size, maxAniso) {
  const rng = mulberry32(202);
  const cRough = makeCanvas(size);
  const rctx = cRough.getContext("2d");
  const height = new Float32Array(size * size);

  rctx.fillStyle = "#c8c8c8";
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 12000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 8;
    const v = Math.round(170 + rng() * 70);
    rctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }
  const img = rctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) height[i] = img[i * 4] / 255;

  return {
    roughnessMap: finalizeColorTex(cRough, maxAniso, 3, 2, false),
    normalMap: heightToNormalTexture(height, size, 1.35, maxAniso),
  };
}

function buildCork(size, maxAniso) {
  const rng = mulberry32(303);
  const cMap = makeCanvas(size);
  const cRough = makeCanvas(size);
  const ctx = cMap.getContext("2d");
  const rctx = cRough.getContext("2d");
  const height = new Float32Array(size * size);

  ctx.fillStyle = "#521a28";
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = "#e0e0e0";
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1 + rng() * 4.5;
    const d = (rng() - 0.5) * 44;
    ctx.fillStyle = `rgba(${86 + d}, ${28 + d * 0.45}, ${42 + d * 0.55}, 0.72)`;
    ctx.fillRect(x, y, s, s * 0.85);
    const rv = Math.round(195 + rng() * 55);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.65)`;
    rctx.fillRect(x, y, s, s);
  }
  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) height[i] = img[i * 4] / 255;

  return {
    map: finalizeColorTex(cMap, maxAniso, 1, 1, true),
    roughnessMap: finalizeColorTex(cRough, maxAniso, 1, 1, false),
    normalMap: heightToNormalTexture(height, size, 2.8, maxAniso),
  };
}

function buildFabric(size, maxAniso) {
  const rng = mulberry32(404);
  const cRough = makeCanvas(size);
  const rctx = cRough.getContext("2d");
  const height = new Float32Array(size * size);
  rctx.fillStyle = "#dcdcdc";
  rctx.fillRect(0, 0, size, size);

  const step = 6;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const weave = ((x / step + y / step) % 2 === 0 ? 22 : -18) + (rng() - 0.5) * 14;
      const v = Math.max(120, Math.min(255, Math.round(212 + weave)));
      rctx.fillStyle = `rgb(${v},${v},${v})`;
      rctx.fillRect(x, y, step - 1, step - 1);
    }
  }
  const img = rctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) height[i] = img[i * 4] / 255;

  return {
    roughnessMap: finalizeColorTex(cRough, maxAniso, 4, 4, false),
    normalMap: heightToNormalTexture(height, size, 1.9, maxAniso),
  };
}

function buildBrushedMetal(size, maxAniso) {
  const rng = mulberry32(505);
  const cRough = makeCanvas(size);
  const rctx = cRough.getContext("2d");
  const height = new Float32Array(size * size);
  rctx.fillStyle = "#525252";
  rctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = Math.round(58 + rng() * 52);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(0, y, size, 1);
    for (let x = 0; x < size; x++) height[y * size + x] = v / 255;
  }
  return {
    roughnessMap: finalizeColorTex(cRough, maxAniso, 2, 2, false),
    normalMap: heightToNormalTexture(height, size, 0.9, maxAniso),
  };
}

function buildCelestialRug(size, maxAniso) {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  grad.addColorStop(0, "#241b4e");
  grad.addColorStop(0.6, "#1b1440");
  grad.addColorStop(1, "#120c2c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric gold celestial rings & tick marks
  ctx.strokeStyle = "#d9a959";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.39, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.25, 0, Math.PI * 2); ctx.stroke();

  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r1 = i % 3 === 0 ? size * 0.365 : size * 0.378;
    const r2 = size * 0.39;
    ctx.strokeStyle = i % 3 === 0 ? "#f2cb7a" : "#b98e46";
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // Crescent moon centerpiece
  ctx.fillStyle = "#f2cb7a";
  ctx.beginPath(); ctx.arc(cx, cy, size * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#201749";
  ctx.beginPath(); ctx.arc(cx + size * 0.04, cy - size * 0.02, size * 0.105, 0, Math.PI * 2); ctx.fill();

  // Scattered gold star sparkles
  const rng = mulberry32(707);
  ctx.fillStyle = "#ffe5a8";
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const rad = size * (0.18 + rng() * 0.22);
    const sx = cx + Math.cos(a) * rad;
    const sy = cy + Math.sin(a) * rad;
    const sr = 2 + rng() * 4;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildPosterArt(size, maxAniso) {
  const c = makeCanvas(size);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f6efe0";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#1f1722";
  ctx.fillRect(42, 46, size - 84, 72);
  ctx.fillStyle = "#f6efe0";
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("JOURNEY", size / 2, 95);

  ctx.strokeStyle = "#d92d20";
  ctx.lineWidth = 6;
  const pts = [
    [0.28, 178, "2023"],
    [0.72, 258, "2024"],
    [0.28, 338, "2025"],
    [0.72, 418, "2026"],
  ];
  ctx.beginPath();
  ctx.moveTo(size * pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(size * pts[i][0], pts[i][1]);
  ctx.stroke();

  for (const [fx, y, yr] of pts) {
    ctx.fillStyle = "#d92d20";
    ctx.beginPath(); ctx.arc(size * fx, y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1f1722";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = fx < 0.5 ? "left" : "right";
    ctx.fillText(yr, fx < 0.5 ? size * fx + 28 : size * fx - 28, y + 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function buildSkyBackdrop(maxAniso) {
  const c = makeCanvas(1024);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, "#05071b");
  g.addColorStop(0.55, "#111642");
  g.addColorStop(0.84, "#2a1f5e");
  g.addColorStop(1, "#52336e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  const rng = mulberry32(909);
  for (let i = 0; i < 190; i++) {
    const x = rng() * 1024;
    const y = rng() * 680;
    const r = 0.6 + rng() * 2.2;
    const a = 0.35 + rng() * 0.65;
    ctx.fillStyle = rng() > 0.78 ? `rgba(255,222,168,${a})` : `rgba(218,228,255,${a})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function buildContactShadowTexture() {
  const c = makeCanvas(256);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  g.addColorStop(0, "rgba(6, 4, 16, 0.72)");
  g.addColorStop(0.45, "rgba(6, 4, 16, 0.34)");
  g.addColorStop(1, "rgba(6, 4, 16, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createPbrLibrary(renderer) {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
  const size = 512; // crisp procedural micro-detail with fast boot & lean VRAM
  const wood = buildWood(size, maxAniso);
  const plaster = buildPlaster(size, maxAniso);
  const cork = buildCork(size, maxAniso);
  const fabric = buildFabric(size, maxAniso);
  const metal = buildBrushedMetal(size, maxAniso);
  const rug = buildCelestialRug(1024, maxAniso);
  const poster = buildPosterArt(512, maxAniso);
  const sky = buildSkyBackdrop(maxAniso);
  const contactShadow = buildContactShadowTexture();

  const all = [
    wood.map, wood.roughnessMap, wood.normalMap,
    plaster.roughnessMap, plaster.normalMap,
    cork.map, cork.roughnessMap, cork.normalMap,
    fabric.roughnessMap, fabric.normalMap,
    metal.roughnessMap, metal.normalMap,
    rug, poster, sky, contactShadow,
  ];

  return {
    wood, plaster, cork, fabric, metal, rug, poster, sky, contactShadow, maxAniso,
    dispose() {
      for (const t of all) t.dispose();
    },
  };
}
