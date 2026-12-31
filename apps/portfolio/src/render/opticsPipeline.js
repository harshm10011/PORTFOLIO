import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/**
 * Linear-space feature-film color grade pass (no double tone mapping):
 *  - Subtle 35mm crimson-amber halation on bright highlights
 *  - Three-way Lift / Gamma / Gain split toning (deep cool indigo-teal shadows, warm golden tungsten highlights)
 *  - Film-negative shadow desaturation + gentle S-curve contrast + selective vibrance
 *  - Soft anamorphic elliptical vignette, edge chromatic dispersion & fine animated 35mm grain
 * OutputPass runs once afterward to apply ACES Filmic tone mapping and linear -> sRGB encoding.
 */
const LensGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.24 },
    uChroma: { value: 0.0012 },
    uGrain: { value: 0.014 },
    uHalation: { value: 0.14 },
    uContrast: { value: 1.07 },
    uSaturation: { value: 1.12 },
    uShadowTint: { value: new THREE.Color(0.90, 0.94, 1.09) },
    uMidTint: { value: new THREE.Color(1.00, 0.99, 1.02) },
    uHighTint: { value: new THREE.Color(1.09, 1.01, 0.90) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uVignette;
    uniform float uChroma;
    uniform float uGrain;
    uniform float uHalation;
    uniform float uContrast;
    uniform float uSaturation;
    uniform vec3 uShadowTint;
    uniform vec3 uMidTint;
    uniform vec3 uHighTint;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float lumaOf(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Edge-only micro chromatic dispersion (razor sharp in center)
      vec2 ca = centered * uChroma * (r2 * 4.2);
      float colR = texture2D(tDiffuse, vUv + ca).r;
      vec4 base = texture2D(tDiffuse, vUv);
      float colB = texture2D(tDiffuse, vUv - ca).b;
      vec3 color = vec3(colR, base.g, colB);

      // Delicate 35mm film halation: soft red-amber glow blooming off hot specular/lamp highlights
      vec2 texel = 3.2 / uResolution;
      vec3 halo = vec3(0.0);
      halo += texture2D(tDiffuse, vUv + vec2( texel.x,  0.0)).rgb;
      halo += texture2D(tDiffuse, vUv + vec2(-texel.x,  0.0)).rgb;
      halo += texture2D(tDiffuse, vUv + vec2( 0.0,  texel.y)).rgb;
      halo += texture2D(tDiffuse, vUv + vec2( 0.0, -texel.y)).rgb;
      halo *= 0.25;
      float haloMask = smoothstep(1.22, 2.8, lumaOf(halo));
      color += vec3(1.0, 0.42, 0.16) * halo * haloMask * uHalation;

      // Subtle lifted film black toe (prevents clipped digital blacks while keeping rich contrast)
      color = max(color, vec3(0.0));
      color = color * 0.992 + vec3(0.0022, 0.0026, 0.0052);

      // Linear mid-grey pivoted contrast (0.18 middle grey like cinema DI grading)
      const float pivot = 0.18;
      color = pivot * pow(max(color / pivot, vec3(0.0001)), vec3(uContrast));

      // Three-way Lift / Gamma / Gain split toning
      float luma = lumaOf(color);
      float shadowW = 1.0 - smoothstep(0.02, 0.34, luma);
      float highW = smoothstep(0.28, 1.15, luma);
      float midW = clamp(1.0 - shadowW - highW, 0.0, 1.0);
      vec3 gradeTint = uShadowTint * shadowW + uMidTint * midW + uHighTint * highW;
      color *= gradeTint;

      // Film-negative style saturation: cleaner neutral shadows, richer midtones & warm glows
      float gLuma = lumaOf(color);
      float satFactor = mix(0.88, uSaturation, smoothstep(0.03, 0.28, gLuma));
      // Softly protect ultra-bright highlights from clipping into harsh neon
      satFactor = mix(satFactor, 0.96, smoothstep(1.3, 2.8, gLuma));
      color = mix(vec3(gLuma), color, satFactor);

      // Soft anamorphic elliptical vignette (slightly wider horizontally like a cinema lens)
      vec2 vigUv = centered * vec2(1.16, 1.38);
      float vig = 1.0 - smoothstep(0.30, 1.02, length(vigUv)) * uVignette;
      color *= vig;

      // Organic animated 35mm film grain (stronger in mids/shadows, fades in bright highlights)
      float grainMask = 1.0 - smoothstep(0.55, 1.8, gLuma) * 0.65;
      float n = (hash12(vUv * uResolution + fract(uTime * 23.9) * 127.1) - 0.5) * uGrain * grainMask;
      color = max(color + n, vec3(0.0));

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

function querySafeMsaaSamples(renderer) {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) return 0;
  try {
    const counts = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    if (!counts || !counts.length) return 0;
    const maxSupported = Math.max(...counts);
    return Math.min(4, maxSupported);
  } catch {
    return 0;
  }
}

export function createOpticsPipeline(renderer, scene, camera, width, height) {
  const dpr = renderer.getPixelRatio();
  const rtW = Math.max(1, Math.floor(width * dpr));
  const rtH = Math.max(1, Math.floor(height * dpr));
  const samples = querySafeMsaaSamples(renderer);

  // Half-float linear HDR render target with hardware WebGL2 4x MSAA (per optics.md)
  const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    samples,
    depthBuffer: true,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(dpr);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Single half-res BloomPass keeps selective HDR neon glow cinematic without washing out
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.26, // strength
    0.50, // radius
    1.28  // threshold
  );
  composer.addPass(bloomPass);

  const lensPass = new ShaderPass(LensGradeShader);
  lensPass.uniforms.uResolution.value.set(rtW, rtH);
  composer.addPass(lensPass);

  // Single ACES Filmic tone mapping + linear-to-sRGB output conversion (zero double tone mapping)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    samples,
    composer,
    bloomPass,
    lensPass,
    resize(w, h) {
      const nextDpr = renderer.getPixelRatio();
      composer.setPixelRatio(nextDpr);
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      lensPass.uniforms.uResolution.value.set(Math.floor(w * nextDpr), Math.floor(h * nextDpr));
    },
    render(elapsedSeconds) {
      lensPass.uniforms.uTime.value = elapsedSeconds;
      composer.render();
    },
    dispose() {
      bloomPass.dispose();
      renderTarget.dispose();
      composer.dispose();
    },
  };
}
