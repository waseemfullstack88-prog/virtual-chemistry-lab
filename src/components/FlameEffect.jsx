import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Helper to create a soft radial gradient canvas texture
function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 64, 64);

  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// Particle representation
class FlameParticle {
  constructor() {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.life = 0;
    this.maxLife = 0;
    this.initialSize = 0;
    this.active = false;
    this.rFraction = 0;
    this.isExplosion = false;
  }
}

// Flame Particle System Manager
class FlameParticleSystem {
  constructor(scene, tipPosition, maxParticlesVal = 200) {
    this.scene = scene;
    this.tipPosition = tipPosition || new THREE.Vector3(0, 1.84, 0);

    const MAX_PARTICLES = Math.max(16, Math.floor(maxParticlesVal));
    this.maxParticles = MAX_PARTICLES;

    // Track state values with interpolation
    this.currentGasFlow = 0;
    this.currentAirFlow = 0;
    this.currentIntensity = 0; // for fade in/out on ignition
    this.currentSaltColor = new THREE.Color('#FFA500');
    this.targetSaltColor = new THREE.Color('#FFA500');

    // Particle pool
    this.particles = Array.from({ length: MAX_PARTICLES }, () => new FlameParticle());
    this.spawnAccumulator = 0;

    // Initialize Geometry
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(MAX_PARTICLES * 3);
    this.colors = new Float32Array(MAX_PARTICLES * 3);
    this.sizes = new Float32Array(MAX_PARTICLES);
    this.opacities = new Float32Array(MAX_PARTICLES);

    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('opacity', new THREE.BufferAttribute(this.opacities, 1));

    // Custom Shader Material
    this.texture = createParticleTexture();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        pointTexture: { value: this.texture }
      },
      vertexShader: `
        attribute float size;
        attribute float opacity;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          vColor = color;
          vOpacity = opacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (480.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D pointTexture;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          gl_FragColor = vec4(vColor, vOpacity) * texture2D(pointTexture, gl_PointCoord);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true
    });

    // Create Points Mesh
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.visible = false;
    this.scene.add(this.points);

    // Dynamic Point Light for Glow
    this.light = new THREE.PointLight(0xffa500, 0, 6);
    this.light.position.set(tipPosition.x, tipPosition.y + 0.55, tipPosition.z);
    this.scene.add(this.light);
  }

  triggerExplosion() {
    this.currentIntensity = 0; // Stop normal flame

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      p.active = true;
      p.isExplosion = true;
      p.position.copy(this.tipPosition);

      // Random spherical burst with upward bias
      const angle1 = Math.random() * Math.PI * 2;
      const angle2 = Math.random() * Math.PI;

      const speed = 2.0 + Math.random() * 4.0;
      p.velocity.set(
        Math.sin(angle2) * Math.cos(angle1) * speed,
        Math.cos(angle2) * speed + 1.5,
        Math.sin(angle2) * Math.sin(angle1) * speed
      );

      p.maxLife = 0.3 + Math.random() * 0.4;
      p.life = p.maxLife;
      p.initialSize = 0.35 + Math.random() * 0.5;
    }
  }

  spawn(gasVal, airVal) {
    const particle = this.particles.find(p => !p.active);
    if (!particle) return; // Pool full

    particle.active = true;
    particle.isExplosion = false;
    particle.position.copy(this.tipPosition);

    // Randomize initial position slightly around tip
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random();
    particle.rFraction = r;
    
    // Gas flow scales the nozzle spread slightly
    const spreadRadius = 0.02 + (gasVal / 100) * 0.055;
    const radius = r * spreadRadius;
    particle.position.x += Math.cos(angle) * radius;
    particle.position.z += Math.sin(angle) * radius;

    // Y speed (rising)
    let speedY = 0.7 + (gasVal / 100) * 1.05;
    if (airVal > 70) {
      speedY *= 1.4; // rapid rising
    } else if (airVal < 30) {
      speedY *= 0.75; // lazy rising
    }
    particle.velocity.y = speedY * (0.85 + Math.random() * 0.3);

    // X/Z speed (flicker/drift)
    let driftScale = 0.12;
    if (airVal < 30) {
      driftScale = 0.32; // wavy, messy flame
    } else if (airVal > 70) {
      driftScale = 0.03; // straight
    }
    particle.velocity.x = (Math.random() - 0.5) * driftScale;
    particle.velocity.z = (Math.random() - 0.5) * driftScale;

    // Lifetime
    let baseLife;
    if (gasVal === 0) {
      baseLife = 0.22; // pilot flame
    } else {
      baseLife = 0.38 + (gasVal / 100) * 0.95;
    }
    particle.maxLife = baseLife * (0.85 + Math.random() * 0.3);
    particle.life = particle.maxLife;

    // Initial Particle Size
    if (gasVal === 0) {
      particle.initialSize = 0.1 + Math.random() * 0.06;
    } else {
      particle.initialSize = 0.2 + (gasVal / 100) * 0.28;
    }
  }

  calculateParticleColor(t, rFraction, airVal) {
    const resultColor = new THREE.Color();

    // Gas = 0: pilot light default warm orange
    if (this.currentGasFlow === 0) {
      const baseColor = new THREE.Color('#ffdfaa');
      return resultColor.copy(baseColor).lerp(this.currentSaltColor, t);
    }

    // Low Air Flow (0 - 30)
    if (airVal <= 30) {
      const baseColor = new THREE.Color('#ffeedd');
      resultColor.copy(baseColor).lerp(this.currentSaltColor, t);
    }
    // Medium Air Flow (31 - 70)
    else if (airVal <= 70) {
      const baseColor = new THREE.Color('#0055ff');
      resultColor.copy(baseColor).lerp(this.currentSaltColor, t);

      // Add intense white core at the very base
      if (t < 0.18) {
        const whiteColor = new THREE.Color('#ffffff');
        resultColor.lerp(whiteColor, 1.0 - (t / 0.18));
      }
    }
    // High Air Flow (71 - 100)
    else {
      // Strong blue inner cone (short height, small radius)
      if (t < 0.35 && rFraction < 0.45) {
        const innerBase = new THREE.Color('#ffffff');
        const innerColor = new THREE.Color('#00ffff');
        resultColor.copy(innerBase).lerp(innerColor, t / 0.35);
      } else {
        // Outer flame: dark purple/blue at bottom, transition to salt color at top
        const outerBaseColor = new THREE.Color('#220088');
        resultColor.copy(outerBaseColor).lerp(this.currentSaltColor, t);
      }
    }

    return resultColor;
  }

  update(deltaTime, gasFlow, airFlow, isIgnited, selectedSaltColor) {
    // 1. Smoothly interpolate control variables
    this.currentGasFlow += (gasFlow - this.currentGasFlow) * Math.min(1, deltaTime * 5.0);
    this.currentAirFlow += (airFlow - this.currentAirFlow) * Math.min(1, deltaTime * 5.0);

    // Smoothly update salt color
    // Default color if no salt: Orange for closed air, Blue for open air
    const defaultColor = this.currentAirFlow <= 30 ? '#ff5500' : '#0055ff';
    const targetHex = selectedSaltColor ? selectedSaltColor : defaultColor;
    this.targetSaltColor.set(targetHex);
    this.currentSaltColor.lerp(this.targetSaltColor, Math.min(1, deltaTime * 5.0));

    // Smoothly update ignition intensity (fade in/out over 0.3s)
    const targetIntensity = isIgnited ? 1.0 : 0.0;
    if (this.currentIntensity !== targetIntensity) {
      const direction = targetIntensity > this.currentIntensity ? 1 : -1;
      this.currentIntensity += direction * (deltaTime / 0.3);
      this.currentIntensity = THREE.MathUtils.clamp(this.currentIntensity, 0.0, 1.0);
    }

    // Toggle points visibility based on current intensity
    this.points.visible = this.currentIntensity > 0;

    // 2. Spawning logic
    if (this.currentIntensity > 0) {
      const spawnRate = this.currentGasFlow === 0 
        ? 32
        : 55 + (this.currentGasFlow / 100) * 165;

      this.spawnAccumulator += spawnRate * deltaTime;
      const spawnCount = Math.floor(this.spawnAccumulator);
      for (let i = 0; i < spawnCount; i++) {
        this.spawn(this.currentGasFlow, this.currentAirFlow);
      }
      this.spawnAccumulator -= spawnCount;
    }

    // 3. Update active particles and arrays
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];

      if (!p.active) {
        this.sizes[i] = 0;
        this.opacities[i] = 0;
        continue;
      }

      p.life -= deltaTime;
      if (p.life <= 0) {
        p.active = false;
        this.sizes[i] = 0;
        this.opacities[i] = 0;
        continue;
      }

      // Physics motion
      if (p.isExplosion) {
        // Explosion particle physics
        p.velocity.y -= 4.0 * deltaTime; // gravity
        p.position.addScaledVector(p.velocity, deltaTime);
        
        const t = 1.0 - (p.life / p.maxLife);
        
        this.positions[i * 3] = p.position.x;
        this.positions[i * 3 + 1] = p.position.y;
        this.positions[i * 3 + 2] = p.position.z;

        this.sizes[i] = p.initialSize * (1.0 - t * 0.5); // stays relatively large
        this.opacities[i] = Math.max(0, 1.0 - t); // fade out

        // Explosion color (yellow to dark red)
        const baseColor = new THREE.Color('#ffdd00');
        const tipColor = new THREE.Color('#aa0000');
        const color = baseColor.lerp(tipColor, t);
        
        this.colors[i * 3] = color.r;
        this.colors[i * 3 + 1] = color.g;
        this.colors[i * 3 + 2] = color.b;
        continue;
      }

      p.position.addScaledVector(p.velocity, deltaTime);

      // Sideways drift & wave motion (larger wave for low air flow)
      if (this.currentAirFlow < 30 && this.currentGasFlow > 0) {
        const waveFreq = 9.0;
        const waveAmp = 0.07;
        const time = Date.now() * 0.005;
        p.position.x += Math.sin(time + p.position.y * waveFreq) * waveAmp * deltaTime;
        p.position.z += Math.cos(time * 0.8 + p.position.y * waveFreq) * waveAmp * deltaTime;
      } else if (this.currentGasFlow > 0) {
        // Subtle drift for higher air flow
        const driftSpeed = this.currentAirFlow > 70 ? 0.015 : 0.04;
        p.position.x += (Math.random() - 0.5) * driftSpeed * deltaTime;
        p.position.z += (Math.random() - 0.5) * driftSpeed * deltaTime;
      }

      // Lifetime progress ratio (0 at base, 1 at tip)
      const t = 1.0 - (p.life / p.maxLife);

      // Write position
      this.positions[i * 3] = p.position.x;
      this.positions[i * 3 + 1] = p.position.y;
      this.positions[i * 3 + 2] = p.position.z;

      // Particle size starts large, shrinks as it rises
      const sizeScale = 1.0 - t * 0.65;
      this.sizes[i] = p.initialSize * sizeScale * this.currentIntensity;

      // Particle opacity fades out near the top
      let opacity;
      if (t < 0.12) {
        opacity = t / 0.12; // fade in from nozzle
      } else {
        opacity = (1.0 - t) / 0.88; // fade out to top
      }
      this.opacities[i] = opacity * this.currentIntensity;

      // Calculate particle color
      const color = this.calculateParticleColor(t, p.rFraction, this.currentAirFlow);
      this.colors[i * 3] = color.r;
      this.colors[i * 3 + 1] = color.g;
      this.colors[i * 3 + 2] = color.b;
    }

    // Request Three.js update buffers
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.attributes.size.needsUpdate = true;
    this.geometry.attributes.opacity.needsUpdate = true;

    // 4. Update PointLight glow
    const targetLightIntensity = !isIgnited
      ? 0
      : (gasFlow === 0 ? 0.25 : (this.currentGasFlow / 100) * 3.2);

    this.light.intensity += (targetLightIntensity - this.light.intensity) * Math.min(1, deltaTime * 5.0);

    const targetLightColor = new THREE.Color();
    if (this.currentGasFlow === 0) {
      targetLightColor.set('#FF8C00');
    } else {
      targetLightColor.copy(this.currentSaltColor);
    }
    this.light.color.lerp(targetLightColor, Math.min(1, deltaTime * 5.0));
  }

  dispose() {
    this.scene.remove(this.points);
    this.scene.remove(this.light);
    if (this.geometry) this.geometry.dispose();
    if (this.material) this.material.dispose();
    if (this.texture) this.texture.dispose();
  }
}

export default React.memo(function FlameEffect({ scene, flameTipY = 1.84, gasFlow, airFlow, isIgnited, selectedSaltColor, explosionTrigger, maxParticles = 200 }) {
  const propsRef = useRef({ gasFlow, airFlow, isIgnited, selectedSaltColor });
  const systemRef = useRef(null);

  // Sync props to ref for the animation loop
  useEffect(() => {
    propsRef.current = { gasFlow, airFlow, isIgnited, selectedSaltColor };
  }, [gasFlow, airFlow, isIgnited, selectedSaltColor]);

  useEffect(() => {
    if (explosionTrigger > 0 && systemRef.current) {
      systemRef.current.triggerExplosion();
    }
  }, [explosionTrigger]);

  useEffect(() => {
    if (!scene) return;

    let mounted = true;
    let animationFrameId = null;

    const system = new FlameParticleSystem(scene, new THREE.Vector3(0, flameTipY, 0), maxParticles);
    systemRef.current = system;

    let lastTime = performance.now();
    const minFrameDelta = 1000 / 60;

    const animate = (time) => {
      if (!mounted) return;
      animationFrameId = requestAnimationFrame(animate);
      if (time - lastTime < minFrameDelta) return;
      const deltaTime = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;

      const { gasFlow: g, airFlow: a, isIgnited: i, selectedSaltColor: c } = propsRef.current;
      system.update(deltaTime, g, a, i, c);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      mounted = false;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (systemRef.current) {
        try { systemRef.current.dispose(); } catch { /* ignore */ }
        systemRef.current = null;
      }
    };
  }, [scene, flameTipY, maxParticles]);

  return null;
});
