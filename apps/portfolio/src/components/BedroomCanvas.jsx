import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createPbrLibrary } from "../render/pbrTextures.js";
import { createNightStudioEnvironment } from "../render/nightEnv.js";
import { createOpticsPipeline } from "../render/opticsPipeline.js";
import { createAtmosphere } from "../render/atmosphere.js";

// Camera stops converted from Blender (x, y, z) -> Three.js Y-up (x, z, -y)
export const CAMERA_STOPS = {
  welcome: { pos: [0.76, 2.16, 3.85], target: [-0.28, 1.42, -1.45], fov: 46 },
  work: { pos: [-0.35, 1.34, -1.04], target: [-0.35, 1.24, -1.94], fov: 42 },
  experience: { pos: [-2.18, 2.02, -0.22], target: [-2.38, 2.02, -2.55], fov: 42 },
  beyond: { pos: [1.55, 2.02, -0.58], target: [2.10, 2.02, -2.54], fov: 42 },
  bookshelf: { pos: [-0.85, 1.45, 0.35], target: [-3.30, 1.38, -0.55], fov: 44 },
  about: { pos: [-1.45, 1.46, -0.18], target: [-3.15, 1.42, -0.55], fov: 38 },
  kindWords: { pos: [0.86, 1.56, -0.68], target: [0.86, 0.80, -1.62], fov: 42 },
  sayHi: { pos: [1.18, 1.38, -0.58], target: [1.18, 0.82, -1.28], fov: 38 },
};

function resolveHotspot(obj) {
  let cur = obj;
  while (cur) {
    const n = cur.name || "";
    if (n.startsWith("HOTSPOT_MONITOR") || n.startsWith("Monitor_")) return "monitor";
    if (n.startsWith("HOTSPOT_POSTER") || n.startsWith("Poster") || n === "PhotoStrip") return "poster";
    if (n.startsWith("HOTSPOT_CORKBOARD") || n.startsWith("Note_") || n.startsWith("Pin_Note_")) return "corkboard";
    if (n.startsWith("HOTSPOT_ABOUT_BOOK")) return "aboutBook";
    if (n.startsWith("HOTSPOT_BOOKSHELF") || n.startsWith("Book_") || n.startsWith("Shelf")) return "bookshelf";
    if (n.startsWith("HOTSPOT_LAMP") || n.startsWith("Lamp")) return "lamp";
    if (n.startsWith("HOTSPOT_LETTERS") || n.startsWith("WaxSeal_") || n === "CuttingMat") return "letters";
    if (n.startsWith("HOTSPOT_CONSOLE") || n.startsWith("Console")) return "console";
    cur = cur.parent;
  }
  return null;
}

const HOTSPOT_LABELS = {
  monitor: "Open Monitor OS (Work)",
  poster: "Open Experience Timeline",
  corkboard: "Open Notice Board",
  bookshelf: "Inspect Bookshelf",
  aboutBook: "Read About Me Storybook",
  lamp: "Toggle Standing Lamp",
  letters: "Read Kind Words Letters",
  console: "Play Link Quest Console",
};

function applyPlanarFrontUV(mesh) {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const posAttr = geo.attributes.position;
  const uvs = new Float32Array(posAttr.count * 2);
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < posAttr.count; i++) {
    uvs[i * 2] = (posAttr.getX(i) - bb.min.x) / spanX;
    uvs[i * 2 + 1] = (posAttr.getY(i) - bb.min.y) / spanY;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function applyPlanarTopUV(mesh) {
  const geo = mesh.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const posAttr = geo.attributes.position;
  const uvs = new Float32Array(posAttr.count * 2);
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
  for (let i = 0; i < posAttr.count; i++) {
    uvs[i * 2] = (posAttr.getX(i) - bb.min.x) / spanX;
    uvs[i * 2 + 1] = (posAttr.getZ(i) - bb.min.z) / spanZ;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

export default function BedroomCanvas({ activeSection, lampOn, wallpaperUrl, onHotspot }) {
  const containerRef = useRef(null);
  const sectionRef = useRef(activeSection);
  const lampRef = useRef(lampOn);
  const onHotspotRef = useRef(onHotspot);
  const cinemaRef = useRef(true);
  const sceneObjectsRef = useRef({ screenMat: null, maxAniso: 4 });
  const [hoverLabel, setHoverLabel] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [qualityLabel, setQualityLabel] = useState("Cinema HDR");

  sectionRef.current = activeSection;
  lampRef.current = lampOn;
  onHotspotRef.current = onHotspot;

  // Clear stale 3D hover tooltip whenever switching room sections
  useEffect(() => {
    setHoverLabel(null);
  }, [activeSection]);

  // Toggle Graphics mode with G key (Cinema HDR MSAA+Bloom+Lens vs Fast Direct)
  useEffect(() => {
    function onKey(e) {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "g" || e.key === "G") {
        cinemaRef.current = !cinemaRef.current;
        setQualityLabel(cinemaRef.current ? "Cinema HDR" : "Balanced");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Live-update Bloodshot wallpaper on the curved 3D monitor screen
  useEffect(() => {
    const { screenMat, maxAniso } = sceneObjectsRef.current;
    if (!screenMat || !wallpaperUrl) return;
    const texLoader = new THREE.TextureLoader();
    texLoader.load(wallpaperUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      screenMat.map = tex;
      screenMat.emissiveMap = tex;
      screenMat.emissive = new THREE.Color("#ffffff");
      screenMat.emissiveIntensity = 0.95;
      screenMat.needsUpdate = true;
    });
  }, [wallpaperUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0b091e");
    scene.fog = new THREE.FogExp2("#0d0b24", 0.042);

    const camera = new THREE.PerspectiveCamera(46, container.clientWidth / container.clientHeight, 0.1, 50);
    camera.position.set(...CAMERA_STOPS.welcome.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Custom PBR texture library + PMREM Night Studio HDR environment + Optics pipeline + Atmosphere
    const pbr = createPbrLibrary(renderer);
    sceneObjectsRef.current.maxAniso = pbr.maxAniso;
    const env = createNightStudioEnvironment(renderer);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.72;

    const optics = createOpticsPipeline(renderer, scene, camera, container.clientWidth, container.clientHeight);
    const atmosphere = createAtmosphere(scene, pbr.contactShadow);

    // Balanced lighting with dynamic lamp + synchronized local warm bounce (zero double counting)
    const hemi = new THREE.HemisphereLight("#6978d8", "#2d1a1c", 0.56);
    scene.add(hemi);

    const lampLight = new THREE.PointLight("#ffad54", lampRef.current ? 22 : 0, 10.5, 1.5);
    lampLight.position.set(2.55, 2.15, -1.25);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(1024, 1024);
    lampLight.shadow.bias = -0.0005;
    lampLight.shadow.normalBias = 0.055;
    scene.add(lampLight);

    // Local warm bounce light synced with standing lamp (switches cleanly off with zero residual glow)
    const lampBounce = new THREE.PointLight("#ff9b52", lampRef.current ? 6.2 : 0, 6.2, 1.7);
    lampBounce.position.set(1.55, 1.45, -1.45);
    scene.add(lampBounce);

    const moonLight = new THREE.PointLight("#7ba6ff", 16, 11, 1.45);
    moonLight.position.set(-0.25, 2.48, -2.05);
    scene.add(moonLight);

    const crtGlow = new THREE.PointLight("#a8bcff", 3.8, 4.2, 1.8);
    crtGlow.position.set(-0.35, 1.24, -1.42);
    scene.add(crtGlow);

    const saturnLight = new THREE.PointLight("#ff449e", 6.2, 5.5, 1.6);
    saturnLight.position.set(2.15, 2.95, -2.08);
    scene.add(saturnLight);

    const saturnCyan = new THREE.PointLight("#32ebff", 2.8, 4.2, 1.7);
    saturnCyan.position.set(2.25, 2.85, -1.85);
    scene.add(saturnCyan);

    const shelfGlow = new THREE.PointLight("#ffaa78", 3.0, 4.0, 1.8);
    shelfGlow.position.set(-2.45, 1.45, -0.55);
    scene.add(shelfGlow);

    const fillFront = new THREE.DirectionalLight("#958cf5", 0.42);
    fillFront.position.set(1.2, 3.6, 4.6);
    scene.add(fillFront);

    let lampMat = null;
    const fairyMats = [];
    let saturnPlanetMat = null;
    let saturnRingMat = null;
    const interactiveMeshes = [];

    const loader = new GLTFLoader();
    loader.load(
      "/models/bedroom.glb",
      (gltf) => {
        const root = gltf.scene;
        const texLoader = new THREE.TextureLoader();

        root.traverse((child) => {
          if (!child.isMesh) return;
          const n = child.name || "";
          const isShell =
            n.includes("Wall") ||
            n.includes("Floor") ||
            n.includes("Sky") ||
            n.includes("Wainscot") ||
            n.startsWith("Key_") ||
            n.startsWith("Console");
          child.castShadow = !isShell;
          child.receiveShadow = !n.startsWith("Char") && !n.startsWith("Console");

          if (resolveHotspot(child)) interactiveMeshes.push(child);

          // Fix small console screen alignment inside its handheld body
          if (n === "ConsoleScreen") {
            child.position.x += 0.028;
            child.position.z -= 0.015;
            child.material = new THREE.MeshStandardMaterial({
              color: "#2cd4a9",
              emissive: new THREE.Color("#2cd4a9"),
              emissiveIntensity: 1.85,
              roughness: 0.14,
            });
          }

          // Upgrade hero materials with procedural PBR albedo + normal + roughness maps (16x aniso)
          if (n.includes("DeskTop") || n.startsWith("FloorPlank_") || n === "FloorBase") {
            const isFloor = n.includes("Floor");
            child.material = new THREE.MeshStandardMaterial({
              color: isFloor ? "#6b3c2d" : "#9c5a3f",
              map: pbr.wood.map,
              normalMap: pbr.wood.normalMap,
              normalScale: new THREE.Vector2(isFloor ? 0.22 : 0.42, isFloor ? 0.22 : 0.42),
              roughnessMap: pbr.wood.roughnessMap,
              roughness: isFloor ? 0.86 : 0.56,
              metalness: isFloor ? 0.0 : 0.04,
            });
          } else if (n.includes("BackWall") || n === "LeftWall" || n === "RightWall") {
            child.material = new THREE.MeshStandardMaterial({
              color: "#2c2463",
              normalMap: pbr.plaster.normalMap,
              normalScale: new THREE.Vector2(0.28, 0.28),
              roughnessMap: pbr.plaster.roughnessMap,
              roughness: 0.90,
              metalness: 0.0,
            });
          } else if (n.startsWith("Wainscot_")) {
            child.material = new THREE.MeshStandardMaterial({
              color: "#27449c",
              normalMap: pbr.plaster.normalMap,
              normalScale: new THREE.Vector2(0.22, 0.22),
              roughnessMap: pbr.plaster.roughnessMap,
              roughness: 0.68,
              metalness: 0.06,
            });
          } else if (n === "HOTSPOT_CORKBOARD") {
            child.material = new THREE.MeshStandardMaterial({
              color: "#80283d",
              map: pbr.cork.map,
              normalMap: pbr.cork.normalMap,
              normalScale: new THREE.Vector2(0.75, 0.75),
              roughnessMap: pbr.cork.roughnessMap,
              roughness: 0.92,
            });
          } else if (n === "CelestialRug") {
            applyPlanarTopUV(child);
            child.material = new THREE.MeshStandardMaterial({
              map: pbr.rug,
              normalMap: pbr.fabric.normalMap,
              normalScale: new THREE.Vector2(0.45, 0.45),
              roughnessMap: pbr.fabric.roughnessMap,
              roughness: 0.94,
            });
          } else if (n === "RugGoldRing" || n === "RugInnerRing" || n === "RugMoon") {
            child.visible = false; // replaced cleanly by crisp 1024px celestial rug artwork
          } else if (n === "HOTSPOT_POSTER") {
            applyPlanarFrontUV(child);
            child.material = new THREE.MeshStandardMaterial({
              map: pbr.poster,
              roughness: 0.85,
            });
          } else if (n.startsWith("PosterBar_") || n === "PosterHeader" || n.startsWith("PosterPin_")) {
            child.visible = false; // replaced cleanly by crisp 512px timeline poster art
          } else if (n.startsWith("Note_")) {
            child.material = child.material.clone();
            child.material.emissiveIntensity = 0.04;
            child.material.roughness = 0.88;
          } else if (n === "SkyBackdrop") {
            applyPlanarFrontUV(child);
            child.material = new THREE.MeshBasicMaterial({ map: pbr.sky });
          } else if (n === "LampPole" || n.startsWith("DrawerKnob_") || n === "WaterBottleCap" || n === "LampPullChain" || n === "LampPullKnob") {
            child.material = new THREE.MeshStandardMaterial({
              color: "#e2b25e",
              metalness: 0.92,
              roughness: 0.24,
              normalMap: pbr.metal.normalMap,
              normalScale: new THREE.Vector2(0.18, 0.18),
              roughnessMap: pbr.metal.roughnessMap,
            });
          } else if (n.startsWith("Char") && !n.includes("Head") && !n.includes("Neck") && !n.includes("Hand") && !n.includes("Hair") && !n.includes("Pants") && !n.includes("Thigh") && !n.includes("Shin") && !n.includes("Hips")) {
            child.material = child.material.clone();
            child.material.normalMap = pbr.fabric.normalMap;
            child.material.normalScale = new THREE.Vector2(0.35, 0.35);
            child.material.roughnessMap = pbr.fabric.roughnessMap;
            child.material.roughness = 0.88;
          } else if (n === "Pouf" || n === "ChairSeat" || n === "ChairBack") {
            child.material = child.material.clone();
            child.material.normalMap = pbr.fabric.normalMap;
            child.material.normalScale = new THREE.Vector2(0.38, 0.38);
            child.material.roughnessMap = pbr.fabric.roughnessMap;
            child.material.roughness = 0.90;
          } else if (n === "HOTSPOT_MONITOR" || n === "Monitor_BezelRim") {
            child.material = child.material.clone();
            child.material.roughnessMap = pbr.metal.roughnessMap;
            child.material.normalMap = pbr.metal.normalMap;
            child.material.normalScale = new THREE.Vector2(0.12, 0.12);
          } else if (n === "HOTSPOT_LAMP" && child.material) {
            child.material = child.material.clone();
            child.material.color = new THREE.Color("#ffd099");
            child.material.emissive = new THREE.Color("#ff9d3b");
            child.material.emissiveIntensity = lampRef.current ? 2.6 : 0.04;
            lampMat = child.material;
          } else if (n === "HOTSPOT_ABOUT_BOOK" && child.material) {
            child.material = child.material.clone();
            child.material.emissive = new THREE.Color("#ff784a");
            child.material.emissiveIntensity = 1.25;
          } else if (n === "Moon" && child.material) {
            child.material = new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff3cf").multiplyScalar(1.85) });
          } else if (n.startsWith("FairyBulb_")) {
            const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd378").multiplyScalar(2.6) });
            child.material = bm;
            fairyMats.push(bm);
          } else if (n === "SaturnPlanet") {
            saturnPlanetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff2d92").multiplyScalar(2.2) });
            child.material = saturnPlanetMat;
          } else if (n === "Torus.001" || n === "SaturnRing") {
            saturnRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#2ceeff").multiplyScalar(2.4) });
            child.material = saturnRingMat;
          } else if (n.startsWith("Star_")) {
            child.material = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe9bd").multiplyScalar(2.0) });
          } else if (n === "Monitor_Screen") {
            applyPlanarFrontUV(child);
            const mat = new THREE.MeshStandardMaterial({
              color: "#ffffff",
              roughness: 0.14,
              metalness: 0.06,
              emissive: new THREE.Color("#a8b8ff"),
              emissiveIntensity: 0.92,
            });
            child.material = mat;
            sceneObjectsRef.current.screenMat = mat;
            texLoader.load(wallpaperUrl || "/assets/monitor-wallpaper.png", (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.anisotropy = pbr.maxAniso;
              mat.map = tex;
              mat.emissiveMap = tex;
              mat.emissive = new THREE.Color("#ffffff");
              mat.emissiveIntensity = 0.95;
              mat.needsUpdate = true;
            });
          }
        });

        scene.add(root);
        setLoaded(true);
      },
      undefined,
      (err) => console.error("Failed to load bedroom.glb:", err)
    );

    // Pointer parallax & hotspot raycasting
    const pointer = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    let hovered = null;

    function onPointerMove(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      const hitKey = hits.length ? resolveHotspot(hits[0].object) : null;
      if (hitKey !== hovered) {
        hovered = hitKey;
        renderer.domElement.style.cursor = hitKey ? "pointer" : "default";
        setHoverLabel(hitKey ? HOTSPOT_LABELS[hitKey] : null);
      }
    }

    function onClick() {
      if (hovered && onHotspotRef.current) onHotspotRef.current(hovered);
    }

    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h);
      optics.resize(w, h);
    }

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("click", onClick);
    window.addEventListener("resize", onResize);

    // Smooth camera & synchronized lamp bounce loop
    const curPos = new THREE.Vector3(...CAMERA_STOPS.welcome.pos);
    const curTarget = new THREE.Vector3(...CAMERA_STOPS.welcome.target);
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();
    const clock = new THREE.Clock();
    let lampMix = lampRef.current ? 1 : 0;
    let rafId = 0;

    function animate() {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const stop = CAMERA_STOPS[sectionRef.current] || CAMERA_STOPS.welcome;

      // Smooth damped lamp + bounce transition (zero residual glow when off)
      const targetLamp = lampRef.current ? 1 : 0;
      lampMix += (targetLamp - lampMix) * 0.1;
      lampLight.intensity = lampMix * 22;
      lampBounce.intensity = lampMix * 6.2;
      if (lampMat) {
        lampMat.emissiveIntensity = 0.03 + lampMix * 2.57;
      }

      // Parallax breathing offset
      const pStrength = sectionRef.current === "welcome" ? 0.22 : 0.065;
      goalPos.set(
        stop.pos[0] + pointer.x * pStrength + Math.sin(t * 0.35) * 0.028,
        stop.pos[1] + pointer.y * (pStrength * 0.52) + Math.cos(t * 0.42) * 0.018,
        stop.pos[2]
      );
      goalTarget.set(stop.target[0], stop.target[1], stop.target[2]);

      curPos.lerp(goalPos, 0.055);
      curTarget.lerp(goalTarget, 0.06);
      camera.position.copy(curPos);
      camera.lookAt(curTarget);
      camera.fov += (stop.fov - camera.fov) * 0.06;
      camera.updateProjectionMatrix();

      // Living neon Saturn & fairy light gentle pulse
      const neonPulse = 1.0 + Math.sin(t * 1.55) * 0.08;
      saturnLight.intensity = 6.0 * neonPulse;
      if (saturnPlanetMat) saturnPlanetMat.color.set("#ff2d92").multiplyScalar(2.1 * neonPulse);
      if (saturnRingMat) saturnRingMat.color.set("#2ceeff").multiplyScalar(2.3 * (1.0 + Math.cos(t * 1.3) * 0.06));
      for (let i = 0; i < fairyMats.length; i++) {
        fairyMats[i].color.set("#ffd378").multiplyScalar(2.4 + Math.sin(t * 2.4 + i * 0.8) * 0.25);
      }
      crtGlow.intensity = 3.6 + Math.sin(t * 2.0) * 0.2;

      atmosphere.update(t);

      if (cinemaRef.current) {
        optics.render(t);
      } else {
        renderer.render(scene, camera);
      }
    }
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
      atmosphere.dispose();
      optics.dispose();
      env.dispose();
      pbr.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="canvas-wrap" ref={containerRef}>
      {!loaded && (
        <div className="scene-loader">
          <div className="loader-ring" />
          <span>Loading HDR 3D studio room…</span>
        </div>
      )}
      {hoverLabel && (activeSection === "welcome" || activeSection === "experience" || activeSection === "bookshelf") && (
        <div className="hotspot-pill">{hoverLabel}</div>
      )}
      <div className="gfx-badge" title="Press G to toggle Cinema HDR vs Balanced rendering">
        {qualityLabel} · G
      </div>
    </div>
  );
}
