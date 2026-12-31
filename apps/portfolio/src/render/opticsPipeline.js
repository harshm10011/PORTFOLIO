import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/**
 * Custom linear-space subtle cinema lens + grade pass (no harsh halos, no double tone mapping).
 * OutputPass runs once afterward to apply ACES Filmic tone mapping and linear -> sRGB encoding.
 */
const LensGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uVignette: { value: 0.28 },
    uChroma: { value: 0.0011 },
    uGrain: { value: 0.016 },
    uWarmth: { value: 0.03 },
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
    uniform float uWarmth;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Edge-only micro chromatic dispersion (sharp in center)
      vec2 ca = centered * uChroma * (r2 * 4.0);
      float colR = texture2D(tDiffuse, vUv + ca).r;
      vec4 base = texture2D(tDiffuse, vUv);
      float colB = texture2D(tDiffuse, vUv - ca).b;
      vec3 color = vec3(colR, base.g, colB);

      // Subtle twilight warm-key / cool-shadow split toning (in linear space)
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.96, 1.05);
      vec3 highTint = vec3(1.0 + uWarmth, 1.0, 1.0 - uWarmth * 0.65);
      color *= mix(shadowTint, highTint, smoothstep(0.08, 0.75, luma));

      // Gentle optical vignette
      float vig = 1.0 - smoothstep(0.32, 0.96, length(centered) * 1.35) * uVignette;
      color *= vig;

      // Delicate animated film grain to prevent 8-bit sky/wall banding
      float n = (hash12(vUv * uResolution + fract(uTime * 17.3) * 100.0) - 0.5) * uGrain;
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

  // Selective bloom on emissive highlights only (threshold > 1.2 linear HDR so paper/notes never bloom)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.28, // strength
    0.52, // radius
    1.24  // threshold
  );
  composer.addPass(bloomPass);

  const lensPass = new ShaderPass(LensGradeShader);
  lensPass.uniforms.uResolution.value.set(rtW, rtH);
  composer.addPass(lensPass);

  // Single ACES Filmic tone mapping + linear-to-sRGB output conversion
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
      bloomPass.resolution.set(w, h);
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
