import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import FlameEffect from './FlameEffect';
import { BurnerLoopSound } from '../utils/sound';

/** Uniform scale for the 3D burner mesh (smaller = less dominant in viewport). */
const BURNER_SCALE = 0.85;
/** Flame spawn height — must match scaled burner tip (unscaled tip y ≈ 1.84). */
export const FLAME_TIP_Y = 1.84 * BURNER_SCALE;

/** Neutral colour for an empty beaker/flask (looks like plain water). */
const EMPTY_LIQUID_COLOR = '#cfe8f2';

/**
 * Builds a beaker or Erlenmeyer flask mesh group with a colourable liquid
 * inside, sized to sit on the tripod's wire gauze. Returns disposable
 * objects so the caller can swap vessel types cleanly on prop change.
 */
function buildVessel(type, liquidHex) {
  const group = new THREE.Group();
  const disposables = [];

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdceeff,
    transparent: true,
    opacity: 0.4,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: 0x0a1420,
    emissiveIntensity: 0.4,
    side: THREE.DoubleSide,
  });
  disposables.push(glassMaterial);

  // Bright rim outline at the vessel's opening so the glass edge reads clearly
  // even against a dark background.
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xeaf6ff,
    roughness: 0.15,
    metalness: 0.1,
    emissive: 0x88bbdd,
    emissiveIntensity: 0.25,
  });
  disposables.push(rimMaterial);

  const liquidMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(liquidHex || EMPTY_LIQUID_COLOR),
    transparent: true,
    opacity: 0.88,
    roughness: 0.25,
    metalness: 0,
  });
  disposables.push(liquidMaterial);

  let liquidMesh;

  if (type === 'flask') {
    // Erlenmeyer-flask silhouette via a lathe profile (r, y) bottom -> top.
    const profile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.32, 0.04),
      new THREE.Vector2(0.15, 0.4),
      new THREE.Vector2(0.1, 0.4),
      new THREE.Vector2(0.1, 0.6),
      new THREE.Vector2(0.12, 0.62),
    ];
    const glassGeo = new THREE.LatheGeometry(profile, 32);
    disposables.push(glassGeo);
    const glass = new THREE.Mesh(glassGeo, glassMaterial);
    group.add(glass);

    const rimGeo = new THREE.TorusGeometry(0.115, 0.009, 10, 28);
    disposables.push(rimGeo);
    const rim = new THREE.Mesh(rimGeo, rimMaterial);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.615;
    group.add(rim);

    // Liquid fills the wide lower body only (up to just below the shoulder).
    const liquidProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.3, 0.0),
      new THREE.Vector2(0.3, 0.03),
      new THREE.Vector2(0.19, 0.26),
      new THREE.Vector2(0.0, 0.26),
    ];
    const liquidGeo = new THREE.LatheGeometry(liquidProfile, 32);
    disposables.push(liquidGeo);
    liquidMesh = new THREE.Mesh(liquidGeo, liquidMaterial);
    liquidMesh.position.y = 0.015;
    group.add(liquidMesh);
  } else {
    // Beaker: simple open-top cylinder.
    const glassGeo = new THREE.CylinderGeometry(0.3, 0.28, 0.55, 32, 1, true);
    disposables.push(glassGeo);
    const glass = new THREE.Mesh(glassGeo, glassMaterial);
    glass.position.y = 0.275;
    group.add(glass);

    const rimGeo = new THREE.TorusGeometry(0.3, 0.011, 10, 32);
    disposables.push(rimGeo);
    const rim = new THREE.Mesh(rimGeo, rimMaterial);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.55;
    group.add(rim);

    // Thin base disc so the beaker doesn't look bottomless.
    const baseGeo = new THREE.CircleGeometry(0.285, 32);
    disposables.push(baseGeo);
    const base = new THREE.Mesh(baseGeo, glassMaterial);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.005;
    group.add(base);

    const liquidGeo = new THREE.CylinderGeometry(0.275, 0.26, 0.3, 32);
    disposables.push(liquidGeo);
    liquidMesh = new THREE.Mesh(liquidGeo, liquidMaterial);
    liquidMesh.position.y = 0.16;
    group.add(liquidMesh);
  }

  return { group, liquidMesh, liquidMaterial, dispose: () => disposables.forEach((d) => d.dispose()) };
}

function BunsenBurner({ gasFlow, airFlow, isIgnited, vesselType = 'beaker', liquidColor, explosionTrigger }) {
  const containerRef = useRef(null);
  const [sceneInstance, setSceneInstance] = useState(null);

  // Keep refs of Three.js objects to update them on prop changes
  const collarRef = useRef(null);
  const gasFlowRef = useRef(gasFlow);
  const explosionStateRef = useRef({ active: false, timer: 0 });
  const standGroupRef = useRef(null);
  const vesselStateRef = useRef({ current: null, type: null }); // { group, liquidMesh }

  useEffect(() => {
    if (explosionTrigger > 0) {
      explosionStateRef.current.active = true;
      explosionStateRef.current.timer = 0.5; // 0.5 seconds of shake
    }
  }, [explosionTrigger]);

  // Keep gasFlowRef in sync with the prop
  useEffect(() => {
    gasFlowRef.current = gasFlow;
  }, [gasFlow]);

  // Burner flame sound — created once per mounted burner, torn down on unmount
  const burnerSoundRef = useRef(null);
  useEffect(() => {
    burnerSoundRef.current = new BurnerLoopSound();
    return () => {
      burnerSoundRef.current?.stop();
      burnerSoundRef.current = null;
    };
  }, []);

  // Ignite/extinguish toggles the sound on/off
  useEffect(() => {
    const sound = burnerSoundRef.current;
    if (!sound) return;
    if (isIgnited) {
      sound.start(gasFlow, airFlow);
    } else {
      sound.stop();
    }
    // Only react to isIgnited here — gas/air changes are handled below while lit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isIgnited]);

  // While lit, gas/air flow changes live-update the sound in real time
  useEffect(() => {
    const sound = burnerSoundRef.current;
    if (!sound || !isIgnited) return;
    sound.update(gasFlow, airFlow);
  }, [gasFlow, airFlow, isIgnited]);

  // Keep refs of the latest ignite/flow state for the pause/resume listeners below,
  // which are registered once and would otherwise close over stale values
  const isIgnitedRef = useRef(isIgnited);
  const airFlowRef = useRef(airFlow);
  useEffect(() => {
    isIgnitedRef.current = isIgnited;
  }, [isIgnited]);
  useEffect(() => {
    airFlowRef.current = airFlow;
  }, [airFlow]);

  // Silence the burner sound when the app is minimized/backgrounded — otherwise
  // it keeps looping until the app is fully closed. Resume it automatically if
  // the flame is still lit when the app comes back to the foreground.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let pauseListener;
    let resumeListener;

    CapacitorApp.addListener('pause', () => {
      burnerSoundRef.current?.stop();
    }).then((listener) => {
      pauseListener = listener;
    });

    CapacitorApp.addListener('resume', () => {
      if (isIgnitedRef.current) {
        burnerSoundRef.current?.start(gasFlowRef.current, airFlowRef.current);
      }
    }).then((listener) => {
      resumeListener = listener;
    });

    return () => {
      pauseListener?.remove();
      resumeListener?.remove();
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Setup Scene, Camera, WebGLRenderer
    const width = container.clientWidth;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    // Lighter navy background so the burner reads clearly against it
    scene.background = new THREE.Color('#1a2338');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    // Position camera slightly above and to the side — pulled back/up from the
    // original framing to fit the taller stand + vessel assembly on top of the burner.
    camera.position.set(2.4, 3.0, 4.1);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    // Accessibility: label the canvas and make it focusable
    renderer.domElement.setAttribute('aria-label', 'Interactive Bunsen Burner Simulation');
    renderer.domElement.tabIndex = 0;
    container.appendChild(renderer.domElement);

    // 2. Setup Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 8;
    // Don't allow camera to go below the table surface
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0, FLAME_TIP_Y * 1.05, 0);

    // 3. Add Ambient and Directional Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.0);
    dirLight1.position.set(5, 8, 5);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xa5b4fc, 0.45); // Subtle violet rim light
    dirLight2.position.set(-5, 4, -5);
    scene.add(dirLight2);

    // Grid and floor plane, brightened for clear contrast against the burner
    const grid = new THREE.GridHelper(8, 16, 0x475569, 0x2a3648);
    grid.position.y = 0;
    scene.add(grid);

    const floorGeo = new THREE.PlaneGeometry(12, 12);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x141c30,
      roughness: 0.9,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.001; // Slightly below grid to avoid Z-fighting
    scene.add(floor);

    // 5. Build Bunsen Burner Model
    const burnerGroup = new THREE.Group();

    // Standard materials — brightened so the burner reads clearly against the scene
    const darkMetalMaterial = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.5,
      metalness: 0.8,
    });

    const brightMetalMaterial = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.95,
    });

    const brassMaterial = new THREE.MeshStandardMaterial({
      color: 0xd9a52c,
      roughness: 0.3,
      metalness: 0.9,
    });

    // 5a. Base (flat wide cylinder)
    const baseGeo = new THREE.CylinderGeometry(0.7, 0.75, 0.12, 32);
    const base = new THREE.Mesh(baseGeo, darkMetalMaterial);
    base.position.y = 0.06;
    burnerGroup.add(base);

    // 5b. Gas inlet (small tube extending from base side)
    const inletGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.45, 16);
    const inlet = new THREE.Mesh(inletGeo, darkMetalMaterial);
    inlet.rotation.z = Math.PI / 2;
    inlet.position.set(-0.55, 0.06, 0);
    burnerGroup.add(inlet);

    // 5c. Barrel (tall narrow cylinder)
    const barrelGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.6, 32);
    const barrel = new THREE.Mesh(barrelGeo, brightMetalMaterial);
    barrel.position.y = 0.12 + 0.8;
    burnerGroup.add(barrel);

    // 5d. Air hole collar (rotatable brass ring around lower barrel)
    const collarGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.22, 32);
    const collar = new THREE.Mesh(collarGeo, brassMaterial);
    collar.position.y = 0.32;
    
    // Add air hole indicators on collar so rotation is visual
    const indicatorGeo = new THREE.BoxGeometry(0.04, 0.12, 0.06);
    const indicatorMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
    
    // Create 4 air holes
    for (let i = 0; i < 4; i++) {
      const hole = new THREE.Mesh(indicatorGeo, indicatorMat);
      const angle = (i * Math.PI) / 2;
      hole.position.set(Math.cos(angle) * 0.11, 0, Math.sin(angle) * 0.11);
      hole.rotation.y = -angle;
      collar.add(hole);
    }
    burnerGroup.add(collar);
    collarRef.current = collar;

    // 5e. Barrel tip (slightly narrower top collar)
    const tipGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.12, 32);
    const tip = new THREE.Mesh(tipGeo, brightMetalMaterial);
    tip.position.y = 1.72 + 0.06;
    burnerGroup.add(tip);

    // 5f. Tripod stand — three legs rising from the tabletop around the burner
    // up to a ring that holds the wire gauze, positioned so the flame rises
    // up through the legs to heat the vessel resting on top.
    const standGroup = new THREE.Group();
    const STAND_RING_Y = 2.32;
    const STAND_RING_RADIUS = 0.44;
    const LEG_BOTTOM_RADIUS = 0.86;
    const LEG_BOTTOM_Y = 0.1;

    const legDir = new THREE.Vector3();
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const bx = Math.cos(angle) * LEG_BOTTOM_RADIUS;
      const bz = Math.sin(angle) * LEG_BOTTOM_RADIUS;
      const tx = Math.cos(angle) * STAND_RING_RADIUS;
      const tz = Math.sin(angle) * STAND_RING_RADIUS;

      legDir.set(tx - bx, STAND_RING_Y - LEG_BOTTOM_Y, tz - bz);
      const legLength = legDir.length();
      const legGeo = new THREE.CylinderGeometry(0.028, 0.028, legLength, 12);
      const leg = new THREE.Mesh(legGeo, darkMetalMaterial);
      // Position at midpoint, then orient the cylinder (default +Y axis) along legDir
      leg.position.set((bx + tx) / 2, (LEG_BOTTOM_Y + STAND_RING_Y) / 2, (bz + tz) / 2);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), legDir.clone().normalize());
      standGroup.add(leg);
    }

    // Ring that the wire gauze rests on
    const ringGeo = new THREE.TorusGeometry(STAND_RING_RADIUS, 0.025, 12, 32);
    const ring = new THREE.Mesh(ringGeo, darkMetalMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = STAND_RING_Y;
    standGroup.add(ring);

    // Wire gauze — a thin dark disc with a crosshatch pattern texture
    const gauzeCanvas = document.createElement('canvas');
    gauzeCanvas.width = 128;
    gauzeCanvas.height = 128;
    const gCtx = gauzeCanvas.getContext('2d');
    gCtx.fillStyle = '#3a4150';
    gCtx.fillRect(0, 0, 128, 128);
    gCtx.strokeStyle = '#20242e';
    gCtx.lineWidth = 3;
    for (let g = 0; g <= 128; g += 16) {
      gCtx.beginPath(); gCtx.moveTo(g, 0); gCtx.lineTo(g, 128); gCtx.stroke();
      gCtx.beginPath(); gCtx.moveTo(0, g); gCtx.lineTo(128, g); gCtx.stroke();
    }
    const gauzeTexture = new THREE.CanvasTexture(gauzeCanvas);
    const gauzeGeo = new THREE.CylinderGeometry(STAND_RING_RADIUS * 0.98, STAND_RING_RADIUS * 0.98, 0.02, 32);
    const gauzeMat = new THREE.MeshStandardMaterial({ map: gauzeTexture, roughness: 0.8, metalness: 0.4 });
    const gauze = new THREE.Mesh(gauzeGeo, gauzeMat);
    gauze.position.y = STAND_RING_Y + 0.015;
    standGroup.add(gauze);

    burnerGroup.add(standGroup);
    standGroupRef.current = { group: standGroup, baseY: STAND_RING_Y + 0.025 };

    // 5g. Vessel (beaker or flask) resting on the gauze, holding the solution
    const vessel = buildVessel(vesselType, liquidColor);
    vessel.group.position.y = STAND_RING_Y + 0.025;
    standGroup.add(vessel.group);
    vesselStateRef.current = { ...vessel, type: vesselType };

    burnerGroup.scale.setScalar(BURNER_SCALE);
    scene.add(burnerGroup);

    // Save scene instance for FlameEffect React component
    setSceneInstance(scene);

    // 6. Animation / Render Loop (capped to 60fps)
    let animationFrameId;
    let lastRenderTime = performance.now();
    const minFrameDelta = 1000 / 60;
    const animate = (time) => {
      animationFrameId = requestAnimationFrame(animate);
      if (time - lastRenderTime < minFrameDelta) return;
      const delta = (time - lastRenderTime) / 1000;
      lastRenderTime = time;

      controls.update();

      // Apply camera shake if exploding
      if (explosionStateRef.current.active) {
        explosionStateRef.current.timer -= delta;
        if (explosionStateRef.current.timer <= 0) {
          explosionStateRef.current.active = false;
        } else {
          const intensity = explosionStateRef.current.timer * 0.8; // Max shake 0.4 units
          camera.position.x += (Math.random() - 0.5) * intensity;
          camera.position.y += (Math.random() - 0.5) * intensity;
          camera.position.z += (Math.random() - 0.5) * intensity;
        }
      }

      renderer.render(scene, camera);
    };
    animationFrameId = requestAnimationFrame(animate);

    // 7. Handle responsive window resize
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Cleanup function
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      
      // Dispose all meshes, geometries, materials, and textures
      scene.traverse((object) => {
        if (object.isMesh) {
          if (object.geometry) object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach((mat) => {
              if (mat.map) mat.map.dispose();
              mat.dispose();
            });
          } else if (object.material) {
            if (object.material.map) object.material.map.dispose();
            object.material.dispose();
          }
        }
        if (object.type === 'GridHelper' && object.geometry) {
          object.geometry.dispose();
        }
      });
      if (floorGeo) floorGeo.dispose();
      if (floorMat) floorMat.dispose();

      if (container && renderer.domElement) container.removeChild(renderer.domElement);
      setSceneInstance(null);
    };
  }, []);

  // Update properties on changes
  useEffect(() => {
    // Air flow visually rotates the collar
    if (collarRef.current) {
      collarRef.current.rotation.y = (airFlow / 100) * Math.PI;
    }
  }, [airFlow]);

  // Solution colour updates live as salts are added to / removed from the vessel
  useEffect(() => {
    const vessel = vesselStateRef.current;
    if (vessel?.liquidMaterial) {
      vessel.liquidMaterial.color.set(liquidColor || EMPTY_LIQUID_COLOR);
    }
  }, [liquidColor]);

  // Swap the glassware model when the learner toggles beaker <-> flask
  useEffect(() => {
    const standState = standGroupRef.current;
    const currentVessel = vesselStateRef.current;
    if (!standState || !currentVessel || currentVessel.type === vesselType) return;

    standState.group.remove(currentVessel.group);
    currentVessel.dispose();

    const nextVessel = buildVessel(vesselType, liquidColor);
    nextVessel.group.position.y = standState.baseY;
    standState.group.add(nextVessel.group);
    vesselStateRef.current = { ...nextVessel, type: vesselType };
    // liquidColor is applied fresh at construction time above; the colour-sync
    // effect only needs to react to later changes, not re-run on vessel swap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vesselType]);

  return (
    <div ref={containerRef} className="w-full h-full min-h-[200px] md:min-h-[220px] rounded-2xl overflow-hidden shadow-inner relative">
      {sceneInstance && (
          <FlameEffect
            scene={sceneInstance}
            flameTipY={FLAME_TIP_Y}
            gasFlow={gasFlow}
            airFlow={airFlow}
            isIgnited={isIgnited}
            // The flame is now a plain, realistic heating flame — colour comes
            // from the solution in the vessel above it, not the flame itself.
            selectedSaltColor={null}
            // Determine particle budget based on device
            maxParticles={(typeof navigator !== 'undefined' && (/Mobi|Android|iPhone|iPad|Tablet/i.test(navigator.userAgent) || window.innerWidth <= 768)) ? 60 : 150}
            explosionTrigger={explosionTrigger}
          />
      )}
    </div>
  );
}

export default React.memo(BunsenBurner);
