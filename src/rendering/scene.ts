import * as THREE from 'three';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PhysicsEngine } from '../physics/engine';

export class SimulationScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  physics: PhysicsEngine;
  
  pendulumMeshes: Map<string, { bob: THREE.Mesh, line: THREE.Line }> = new Map();
  springLines: THREE.Line[] = [];

  reticle: THREE.Mesh;
  hitTestSource: any = null;
  hitTestSourceRequested = false;
  controls: OrbitControls;

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  onNodeSelected?: (id: string | null) => void;
  selectedNodeId: string | null = null;

  // Particles
  particleGeo: THREE.BufferGeometry;
  particleMat: THREE.PointsMaterial;
  particles: THREE.Points;
  particlePositions: Float32Array;
  particleLifetimes: Float32Array;
  maxParticles = 5000;
  particleIndex = 0;

  constructor(container: HTMLElement, physics: PhysicsEngine) {
    this.physics = physics;

    this.scene = new THREE.Scene();
    // Background is handled by CSS, we make renderer alpha: true

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.z = 8;
    this.camera.position.y = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.xr.enabled = true;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    container.appendChild(ARButton.createButton(this.renderer, { requiredFeatures: ['hit-test'] }));

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight(0x00ffff, 2, 100);
    pointLight.position.set(0, 5, 5);
    this.scene.add(pointLight);

    const pinkLight = new THREE.PointLight(0xff00ff, 2, 100);
    pinkLight.position.set(5, -5, 5);
    this.scene.add(pinkLight);

    // AR Reticle
    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.15, 0.2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x00ffff })
    );
    this.reticle.matrixAutoUpdate = false;
    this.reticle.visible = false;
    this.scene.add(this.reticle);

    // Particle System Init
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleLifetimes = new Float32Array(this.maxParticles);
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleGeo.setAttribute('lifetime', new THREE.BufferAttribute(this.particleLifetimes, 1));
    this.particleMat = new THREE.PointsMaterial({
      color: 0xff00ff,
      size: 0.1,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.particles = new THREE.Points(this.particleGeo, this.particleMat);
    this.scene.add(this.particles);

    // Events
    window.addEventListener('resize', this.onWindowResize.bind(this));
    window.addEventListener('pointerdown', this.onPointerDown.bind(this));
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  onPointerDown(event: PointerEvent) {
    if (event.target !== this.renderer.domElement) return;

    this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const meshes = Array.from(this.pendulumMeshes.values()).map(m => m.bob);
    const intersects = this.raycaster.intersectObjects(meshes);

    if (intersects.length > 0) {
      const hitMesh = intersects[0].object;
      for (const [id, data] of this.pendulumMeshes) {
        if (data.bob === hitMesh) {
          this.selectedNodeId = id;
          if (this.onNodeSelected) this.onNodeSelected(id);
          break;
        }
      }
    } else {
      this.selectedNodeId = null;
      if (this.onNodeSelected) this.onNodeSelected(null);
    }
  }

  updateXR(frame: any) {
    if (frame) {
      const referenceSpace = this.renderer.xr.getReferenceSpace();
      const session = this.renderer.xr.getSession();

      if (this.hitTestSourceRequested === false && session) {
        session.requestReferenceSpace('viewer').then((referenceSpace: any) => {
          if ((session as any).requestHitTestSource) {
            (session as any).requestHitTestSource({ space: referenceSpace }).then((source: any) => {
              this.hitTestSource = source;
            });
          }
        });

        session.addEventListener('end', () => {
          this.hitTestSourceRequested = false;
          this.hitTestSource = null;
        });

        this.hitTestSourceRequested = true;
      }

      if (this.hitTestSource) {
        const hitTestResults = frame.getHitTestResults(this.hitTestSource);
        if (hitTestResults.length > 0 && referenceSpace) {
          const hit = hitTestResults[0];
          const pose = hit.getPose(referenceSpace);
          this.reticle.visible = true;
          this.reticle.matrix.fromArray(pose.transform.matrix);
        } else {
          this.reticle.visible = false;
        }
      }
    }
  }

  emitParticle(pos: THREE.Vector3) {
    const idx = this.particleIndex * 3;
    this.particlePositions[idx] = pos.x + (Math.random() - 0.5) * 0.2;
    this.particlePositions[idx + 1] = pos.y + (Math.random() - 0.5) * 0.2;
    this.particlePositions[idx + 2] = pos.z + (Math.random() - 0.5) * 0.2;
    this.particleLifetimes[this.particleIndex] = 1.0; // 1 second life

    this.particleIndex = (this.particleIndex + 1) % this.maxParticles;
  }

  updateParticles(dt: number) {
    for (let i = 0; i < this.maxParticles; i++) {
      if (this.particleLifetimes[i] > 0) {
        this.particleLifetimes[i] -= dt;
        // Float up
        this.particlePositions[i * 3 + 1] += dt * 0.5;
        // Fade out
        if (this.particleLifetimes[i] <= 0) {
           this.particlePositions[i * 3] = 9999; // hide
        }
      }
    }
    this.particleGeo.attributes.position.needsUpdate = true;
  }

  updateVisuals(dt: number) {
    // Clear removed pendulums
    for (const [id, meshes] of this.pendulumMeshes) {
      if (!this.physics.pendulums.has(id)) {
        this.scene.remove(meshes.bob);
        this.scene.remove(meshes.line);
        meshes.bob.geometry.dispose();
        (meshes.bob.material as THREE.Material).dispose();
        this.pendulumMeshes.delete(id);
      }
    }

    // Update pendulums
    for (const [id, p] of this.physics.pendulums) {
      if (!this.pendulumMeshes.has(id)) {
        const geometry = new THREE.SphereGeometry(p.mass * 0.15, 32, 32);
        
        const material = new THREE.MeshStandardMaterial({ 
          color: 0x00ffff, 
          emissive: 0x008888,
          roughness: 0.1,
          metalness: 0.9,
          transparent: true,
          opacity: 0.9
        });
        const bob = new THREE.Mesh(geometry, material);
        
        const lineGeo = new THREE.BufferGeometry().setFromPoints([p.pivot, p.bob]);
        const lineMat = new THREE.LineBasicMaterial({ color: 0x88ffff, transparent: true, opacity: 0.6 });
        const line = new THREE.Line(lineGeo, lineMat);
        
        this.scene.add(bob);
        this.scene.add(line);
        this.pendulumMeshes.set(id, { bob, line });
      }

      const meshes = this.pendulumMeshes.get(id)!;
      // Scale based on mass (if it was updated)
      meshes.bob.scale.setScalar(p.mass);
      meshes.bob.position.copy(p.bob);
      meshes.line.geometry.setFromPoints([p.pivot, p.bob]);
      
      const speed = new THREE.Vector3().subVectors(p.bob, p.prevBob).length() / (dt || 0.016);
      const intensity = Math.min(speed * 0.1, 1.0);
      
      const mat = meshes.bob.material as THREE.MeshStandardMaterial;
      
      // Selection highlight
      if (this.selectedNodeId === id) {
        mat.color.setHex(0xffffff);
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 1.0;
        meshes.bob.scale.setScalar(p.mass * 1.2); // Pulse slightly
      } else {
        mat.color.setHSL(0.5 - (intensity * 0.5), 1.0, 0.5);
        mat.emissive.setHSL(0.5 - (intensity * 0.5), 1.0, 0.5);
        mat.emissiveIntensity = 0.5 + intensity * 2.0;
      }

      // Emit particles if speed is very high
      if (speed > 5.0 && Math.random() > 0.5) {
        this.emitParticle(p.bob);
      }
    }

    // Update springs
    this.springLines.forEach(l => {
      l.geometry.dispose();
      this.scene.remove(l);
    });
    this.springLines = [];

    const springMat = new THREE.LineBasicMaterial({ color: 0xff00ff, transparent: true, opacity: 0.8 });
    for (const s of this.physics.springs) {
      const p1 = this.physics.pendulums.get(s.sourceId);
      const p2 = this.physics.pendulums.get(s.targetId);
      if (p1 && p2) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([p1.bob, p2.bob]);
        const line = new THREE.Line(lineGeo, springMat);
        this.scene.add(line);
        this.springLines.push(line);
      }
    }

    this.updateParticles(dt);
  }

  render(_timestamp: number, frame: any, dt: number) {
    this.controls.update();
    this.updateXR(frame);
    this.updateVisuals(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
