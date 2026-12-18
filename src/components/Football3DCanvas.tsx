"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export type Stadium3DMode = "AMBIENT" | "KICKOFF" | "FULLTIME";

function createSoccerBallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, "#101827");
    grad.addColorStop(0.5, "#192438");
    grad.addColorStop(1, "#0B111C");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const cols = 8;
    const rows = 4;
    const cellW = 512 / cols;
    const cellH = 256 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5 + (r % 2 === 0 ? 0 : 0.25)) * cellW;
        const cy = (r + 0.5) * cellH;
        const radius = cellW * 0.34;
        const isGoldAccent = (r + c) % 3 === 0;

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          const px = cx + Math.cos(angle) * radius;
          const py = cy + Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        ctx.fillStyle = isGoldAccent ? "#0D1524" : "#1D2A42";
        ctx.fill();
        ctx.lineWidth = isGoldAccent ? 2 : 1.3;
        ctx.strokeStyle = isGoldAccent ? "#F2B705" : "#388BFF";
        ctx.stroke();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function Football3DCanvas({
  mode = "AMBIENT",
  className = "",
}: {
  mode?: Stadium3DMode;
  className?: string;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<Stadium3DMode>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04060b, 0.055);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(0, 1.4, 9.5);
    camera.lookAt(0, 0.5, 0);

    // Fast, crisp lighting
    const ambient = new THREE.AmbientLight(0xb8d0f8, 0.9);
    scene.add(ambient);

    const blueDir = new THREE.DirectionalLight(0x2d8cff, 2.2);
    blueDir.position.set(-5, 8, 6);
    scene.add(blueDir);

    const goldDir = new THREE.DirectionalLight(0xf2b705, 1.8);
    goldDir.position.set(5, 6, 4);
    scene.add(goldDir);

    // 1. Lightweight 60fps 3D Football
    const ballGroup = new THREE.Group();
    ballGroup.position.set(0, 2.15, 0);
    scene.add(ballGroup);

    const ballTexture = createSoccerBallTexture();
    const ballGeo = new THREE.SphereGeometry(1.1, 28, 28);
    const ballMat = new THREE.MeshPhongMaterial({
      map: ballTexture,
      shininess: 65,
      specular: new THREE.Color(0x5da9ff),
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballGroup.add(ballMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.13, 1);
    const cageEdges = new THREE.EdgesGeometry(cageGeo);
    const cageMat = new THREE.LineBasicMaterial({
      color: 0xf2b705,
      transparent: true,
      opacity: 0.5,
    });
    const cageLines = new THREE.LineSegments(cageEdges, cageMat);
    ballGroup.add(cageLines);

    // 2. Orbital Rings
    const ringGeo1 = new THREE.TorusGeometry(1.72, 0.016, 12, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xf2b705,
      transparent: true,
      opacity: 0.42,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.6;
    ring1.rotation.y = 0.35;
    ballGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.1, 0.012, 12, 64);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0x1d76d2,
      transparent: true,
      opacity: 0.4,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 3;
    ring2.rotation.z = 0.5;
    ballGroup.add(ring2);

    // 3. 3D Pitch Floor
    const pitchGroup = new THREE.Group();
    pitchGroup.position.y = -2.35;
    scene.add(pitchGroup);

    const gridHelper = new THREE.GridHelper(42, 28, 0x1d76d2, 0x0c192c);
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.35;
    pitchGroup.add(gridHelper);

    const centerCircleGeo = new THREE.RingGeometry(2.5, 2.6, 48);
    const centerCircleMat = new THREE.MeshBasicMaterial({
      color: 0xf2b705,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
    });
    const centerCircle = new THREE.Mesh(centerCircleGeo, centerCircleMat);
    centerCircle.rotation.x = -Math.PI / 2;
    centerCircle.position.y = 0.02;
    pitchGroup.add(centerCircle);

    // 4. Lightweight Stadium Particles
    const particleCount = 160;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = Math.random() * 9 - 2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.075,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let targetX = 0;
    let targetY = 0;
    const onPointerMove = (e: PointerEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize, { passive: true });

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const activeMode = modeRef.current;

      if (activeMode === "KICKOFF") {
        ballGroup.position.y = THREE.MathUtils.lerp(ballGroup.position.y, 0.45, 0.09);
        ballMesh.rotation.y += dt * 4.2;
        ballMesh.rotation.x += dt * 1.6;
        cageLines.rotation.y -= dt * 2.8;
        ring1.rotation.z += dt * 2.2;
        ring2.rotation.z -= dt * 1.8;

        camera.position.z = THREE.MathUtils.lerp(camera.position.z, 4.0, 0.07);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.7, 0.07);
        camera.lookAt(0, 0.4, 0);
      } else {
        const baseY = 2.15 + Math.sin(elapsed * 1.35) * 0.13;
        ballGroup.position.y = THREE.MathUtils.lerp(ballGroup.position.y, baseY, 0.08);
        ballMesh.rotation.y += dt * 0.55;
        ballMesh.rotation.x = Math.sin(elapsed * 0.6) * 0.16;
        cageLines.rotation.y += dt * 0.35;
        ring1.rotation.z += dt * 0.45;
        ring2.rotation.z -= dt * 0.35;

        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX * 1.0, 0.06);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 1.45 - targetY * 0.45, 0.06);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, 9.5, 0.06);
        camera.lookAt(0, 0.6, 0);
      }

      particles.rotation.y = elapsed * 0.035;
      pitchGroup.position.z = (elapsed * 1.1) % 1.5;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);

      ballGeo.dispose();
      ballMat.dispose();
      ballTexture.dispose();
      cageGeo.dispose();
      cageEdges.dispose();
      cageMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      centerCircleGeo.dispose();
      centerCircleMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={`pointer-events-none ${className}`} />;
}
