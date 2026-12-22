import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import FlameEffect from './FlameEffect';

export default function MiniFlameQuizPreview({ flameColor }) {
  const mountRef = useRef(null);
  const [scene, setScene] = useState(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const width = mount.clientWidth;
    const height = mount.clientHeight;
    const sceneInstance = new THREE.Scene();
    sceneInstance.background = new THREE.Color('#070d18');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(1.5, 1.8, 2.2);
    camera.lookAt(0, 1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    sceneInstance.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.6);
    keyLight.position.set(2, 3, 2);
    sceneInstance.add(keyLight);

    const standGeo = new THREE.CylinderGeometry(0.2, 0.28, 0.7, 24);
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x8a97a8,
      roughness: 0.35,
      metalness: 0.8,
    });
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.y = 0.35;
    sceneInstance.add(stand);

    setScene(sceneInstance);

    let raf;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      renderer.render(sceneInstance, camera);
    };
    animate();

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      standGeo.dispose();
      standMat.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      setScene(null);
    };
  }, []);

  return (
    <div className="h-36 rounded-xl border border-white/10 overflow-hidden relative bg-slate-950" ref={mountRef}>
      {scene && (
        <FlameEffect
          scene={scene}
          flameTipY={0.8}
          gasFlow={70}
          airFlow={75}
          isIgnited
          selectedSaltColor={flameColor}
          explosionTrigger={0}
        />
      )}
    </div>
  );
}
