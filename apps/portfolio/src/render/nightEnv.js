import * as THREE from "three";

/**
 * Generates a custom HDR-like PMREM environment map tailored to the cozy bedroom palette:
 * warm amber floor lamp (+X), moonlit cobalt window (-Z), pink/cyan neon Saturn (+X/-Z),
 * deep indigo walls, and warm walnut bounce below.
 */
export function createNightStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#0e0c26");

  const addPanel = (color, intensity, pos, rot, w, h) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Warm standing lamp softbox (+X)
  addPanel("#ffb266", 4.5, [6, 2.2, -1], [0, -Math.PI / 2, 0], 4.5, 4.5);
  // Cool moonlit window (-Z)
  addPanel("#6b9aff", 3.4, [-0.4, 2.6, -6.5], [0, 0, 0], 5.5, 4.0);
  // Neon pink Saturn reflection card (+X, -Z, high)
  addPanel("#ff3ca2", 3.8, [3.2, 4.2, -4.2], [0.55, -0.5, 0], 2.6, 1.8);
  // Neon cyan ring accent (+X, -Z, high)
  addPanel("#36e7ff", 2.8, [3.6, 4.0, -3.9], [0.55, -0.5, 0], 1.6, 0.7);
  // Soft lavender front fill (+Z)
  addPanel("#7c72d8", 1.2, [0, 2.2, 6.5], [0, Math.PI, 0], 8.0, 5.0);
  // Warm walnut floor bounce (-Y)
  addPanel("#5c3424", 0.9, [0, -4.5, 0], [-Math.PI / 2, 0, 0], 12, 12);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  return {
    texture: envRT.texture,
    dispose() {
      envRT.dispose();
    },
  };
}
