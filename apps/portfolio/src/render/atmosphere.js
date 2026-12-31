import * as THREE from "three";

/**
 * Volumetric moonlight shaft + cozy window rain streaks + grounded contact shadows + dust motes.
 */
export function createAtmosphere(scene, contactShadowTex) {
  const disposables = [];

  // 1. Volumetric moonlight god-ray drifting diagonally from window into room
  const rayGeo = new THREE.PlaneGeometry(2.55, 3.6, 1, 1);
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color("#7aa8ff") },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float xFade = smoothstep(0.0, 0.28, vUv.x) * (1.0 - smoothstep(0.72, 1.0, vUv.x));
        float yFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float streak = 0.78 + 0.22 * sin(vUv.x * 16.0 + uTime * 0.35);
        float alpha = xFade * yFade * streak * 0.085;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  });
  const rayMesh = new THREE.Mesh(rayGeo, rayMat);
  rayMesh.position.set(-0.22, 1.85, -1.55);
  rayMesh.rotation.set(-0.55, 0.0, 0.0);
  scene.add(rayMesh);
  disposables.push(rayGeo, rayMat);

  // 2. Subtle animated rain streaks on the window glass plane (Blender y=2.66 -> Three z=-2.66)
  const rainGeo = new THREE.PlaneGeometry(2.42, 1.78, 1, 1);
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453123); }
      void main() {
        float cols = 38.0;
        float col = floor(vUv.x * cols);
        float fx = fract(vUv.x * cols);
        float rnd = hash(col * 17.3);
        float speed = 0.16 + rnd * 0.14;
        float yScroll = fract(vUv.y + uTime * speed + rnd * 5.0);
        float drop = smoothstep(0.0, 0.06, yScroll) * smoothstep(0.24, 0.06, yScroll);
        float line = smoothstep(0.42, 0.50, fx) * smoothstep(0.58, 0.50, fx);
        float intensity = drop * line * step(0.48, rnd) * 0.24;
        gl_FragColor = vec4(vec3(0.68, 0.80, 1.0) * intensity, intensity);
      }
    `,
  });
  const rainMesh = new THREE.Mesh(rainGeo, rainMat);
  rainMesh.position.set(-0.25, 2.12, -2.63);
  scene.add(rainMesh);
  disposables.push(rainGeo, rainMat);

  // 3. Soft warm dust motes floating through moonlight & lamp glow
  const moteCount = 95;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 6.2;
    motePos[i * 3 + 1] = 0.35 + Math.random() * 2.9;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 4.2 - 0.5;
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("aPhase", new THREE.BufferAttribute(motePhase, 1));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.45 + aPhase) * 0.08;
        p.x += cos(uTime * 0.32 + aPhase * 1.4) * 0.06;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (18.0 * uPixelRatio) / max(-mv.z, 1.0);
        vAlpha = 0.35 + 0.35 * sin(uTime * 1.1 + aPhase * 2.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d) * vAlpha;
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * a, a);
      }
    `,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);
  disposables.push(moteGeo, moteMat);

  // 4. Soft grounded contact shadow decals under key floor/desk props
  const shadowDecals = [
    { pos: [-0.35, 0.026, -0.62], size: [1.0, 1.0], opacity: 0.62 }, // chair
    { pos: [1.88, 0.026, 0.65], size: [1.15, 1.15], opacity: 0.56 }, // pouf
    { pos: [1.12, 0.026, 1.05], size: [0.55, 0.55], opacity: 0.48 }, // volleyball
    { pos: [-2.25, 0.026, -1.55], size: [0.85, 0.85], opacity: 0.55 }, // plant pot
    { pos: [2.75, 0.026, -1.38], size: [0.9, 0.9], opacity: 0.58 }, // lamp base
    { pos: [1.24, 0.026, -1.72], size: [1.05, 1.15], opacity: 0.50 }, // desk drawer unit
    { pos: [0.86, 0.789, -1.62], size: [1.02, 0.72], opacity: 0.25 }, // cutting mat desk AO
    { pos: [1.18, 0.789, -1.28], size: [0.34, 0.42], opacity: 0.35 }, // handheld console desk AO
  ];
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(planeGeo);
  for (const s of shadowDecals) {
    const mat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: s.opacity,
      depthWrite: false,
    });
    const m = new THREE.Mesh(planeGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(...s.pos);
    m.scale.set(s.size[0], s.size[1], 1);
    scene.add(m);
    disposables.push(mat);
  }

  return {
    update(t) {
      rayMat.uniforms.uTime.value = t;
      rainMat.uniforms.uTime.value = t;
      moteMat.uniforms.uTime.value = t;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
