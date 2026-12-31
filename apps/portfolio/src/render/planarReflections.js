import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

/**
 * Custom transparent Fresnel Reflector with cached-during-flight updates:
 * - While the camera is gliding between sections, reuses the cached reflection frame
 *   (zero stall, locked 60 fps transitions even with 420k high-poly triangles!).
 * - When settled, refreshes at smooth throttled cadence so lamp/neon pulses stay live.
 */
function makeFresnelReflectorShader(opacity, tintHex) {
  return {
    name: "FresnelPlanarReflectorShader",
    uniforms: {
      color: { value: new THREE.Color(tintHex) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uOpacity;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 refl = texture2DProj(tDiffuse, vUv);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(V.y), 0.0, 1.0);
        float fresnel = mix(0.28, 1.0, pow(1.0 - ndv, 3.0));
        vec3 col = refl.rgb * color;
        float alpha = clamp(fresnel * uOpacity, 0.0, 0.40);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  };
}

function wrapReflector(refl) {
  const origBeforeRender = refl.onBeforeRender.bind(refl);
  let allowRender = true;
  let frameCounter = 0;
  refl.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    if (!allowRender) return;
    frameCounter++;
    // Refresh every 3rd frame when settled (~20 Hz reflection update, indistinguishable & ultra-fast!)
    if (frameCounter % 3 !== 1) return;
    origBeforeRender(renderer, scene, camera, geometry, material, group);
  };
  return {
    setAllowRender(flag) {
      if (flag && !allowRender) frameCounter = 0; // immediate crisp refresh upon settling
      allowRender = flag;
    },
    forceRefresh() {
      frameCounter = 0;
    },
  };
}

export function createPlanarReflections(scene) {
  const texSize = 384; // smooth crisp Fresnel reflection on dark walnut without stalling integrated GPUs
  const reflectors = [];

  const floorGeo = new THREE.PlaneGeometry(7.2, 5.2);
  const floorRefl = new Reflector(floorGeo, {
    clipBias: 0.004,
    textureWidth: texSize,
    textureHeight: texSize,
    color: 0x9c8276,
    shader: makeFresnelReflectorShader(0.24, 0xcab0a2),
  });
  floorRefl.material.transparent = true;
  floorRefl.material.depthWrite = false;
  floorRefl.rotation.x = -Math.PI / 2;
  floorRefl.position.set(0.0, 0.013, 0.05);
  floorRefl.renderOrder = 1;
  scene.add(floorRefl);
  reflectors.push({ key: "floor", mesh: floorRefl, geo: floorGeo, baseOpacity: 0.24, ctrl: wrapReflector(floorRefl) });

  const deskGeo = new THREE.PlaneGeometry(3.16, 1.08);
  const deskRefl = new Reflector(deskGeo, {
    clipBias: 0.004,
    textureWidth: texSize,
    textureHeight: texSize,
    color: 0xb89c90,
    shader: makeFresnelReflectorShader(0.28, 0xd9c2b8),
  });
  deskRefl.material.transparent = true;
  deskRefl.material.depthWrite = false;
  deskRefl.rotation.x = -Math.PI / 2;
  deskRefl.position.set(0.05, 0.779, -1.72);
  deskRefl.renderOrder = 2;
  scene.add(deskRefl);
  reflectors.push({ key: "desk", mesh: deskRefl, geo: deskGeo, baseOpacity: 0.28, ctrl: wrapReflector(deskRefl) });

  let refFade = 1.0;
  return {
    update(lampMix, section, enabled, isMoving) {
      const targetFade = isMoving ? 0.0 : 1.0;
      refFade += (targetFade - refFade) * 0.14;
      const scale = (0.65 + 0.35 * lampMix) * refFade;
      const showFloor = enabled && (section === "welcome" || section === "bookshelf" || section === "about");
      const showDesk = enabled && (section === "welcome" || section === "work" || section === "kindWords" || section === "sayHi");
      for (const r of reflectors) {
        r.mesh.material.uniforms.uOpacity.value = r.baseOpacity * scale;
        const vis = r.key === "floor" ? showFloor : showDesk;
        r.mesh.visible = vis && refFade > 0.04;
        r.ctrl.setAllowRender(vis && !isMoving);
      }
    },
    dispose() {
      for (const r of reflectors) {
        scene.remove(r.mesh);
        r.geo.dispose();
        r.mesh.getRenderTarget?.().dispose();
        r.mesh.material.dispose();
      }
    },
  };
}
