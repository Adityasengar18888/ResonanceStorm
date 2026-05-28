import './style.css'
import { PhysicsEngine } from './physics/engine';
import { SimulationScene } from './rendering/scene';
import { NetworkClient } from './network/client';
import * as THREE from 'three';

const container = document.querySelector<HTMLDivElement>('#app')!;

const physics = new PhysicsEngine();
const scene = new SimulationScene(container, physics);
const network = new NetworkClient(physics);

// Inject UI Layer
const ui = document.createElement('div');
ui.id = 'ui-layer';
ui.innerHTML = `
  <div class="header">
    <div>
      <h1>ResonanceStorm</h1>
      <div class="status-text" id="status">Status: Waiting for AR/Network...</div>
      <div class="status-text" style="color: #aaa;">Desktop: Drag to rotate. Press 'p' to spawn nodes.</div>
    </div>
  </div>

  <div id="global-settings" class="glass-panel">
    <h2>Simulation Controls</h2>
    
    <div class="control-group">
      <label><span>Gravity</span> <span id="gravity-val">-9.8</span></label>
      <input type="range" id="gravity-slider" min="-20" max="0" step="0.1" value="-9.81">
    </div>

    <div class="control-group">
      <label><span>Damping Multiplier</span> <span id="damping-val">1.0</span></label>
      <input type="range" id="damping-slider" min="0" max="5" step="0.1" value="1.0">
    </div>

    <div class="control-group">
      <label><span>Spring Tension</span> <span id="spring-val">1.0</span></label>
      <input type="range" id="spring-slider" min="0.1" max="5" step="0.1" value="1.0">
    </div>

    <div class="btn-group" style="flex-direction: column;">
      <button id="pauseBtn" class="secondary">Pause</button>
      <button id="clearBtn" class="danger">Clear Scene</button>
      <button id="discoBtn" style="border-color: #00ffff !important;">Disco Mode 🪩</button>
    </div>
  </div>

  <div id="node-menu" class="glass-panel">
    <h2>Node Properties</h2>
    <div class="status-text" style="margin-bottom: 15px;">ID: <span id="node-id">none</span></div>
    
    <div class="control-group">
      <label><span>Mass</span> <span id="mass-val">1.0</span></label>
      <input type="range" id="mass-slider" min="0.5" max="5" step="0.1" value="1.0">
    </div>

    <div class="control-group">
      <label><span>Driving Force</span> <span id="force-val">0</span></label>
      <input type="range" id="force-slider" min="0" max="20" step="0.5" value="0">
    </div>

    <div class="btn-group">
      <button id="closeNodeMenu">Close</button>
    </div>
  </div>

  <div id="stats-overlay">
    <div class="glass-panel stat-box">
      <div class="stat-value" id="stat-energy">0</div>
      <div class="stat-label">Total Energy</div>
    </div>
    <div class="glass-panel stat-box">
      <div class="stat-value" id="stat-nodes">0</div>
      <div class="stat-label">Active Nodes</div>
    </div>
  </div>
`;
document.body.appendChild(ui);

let placedPendulumsCount = 0;
let lastPlacedId: string | null = null;
const clientId = Math.random().toString(36).substring(7);
let discoInterval: any = null;

// --- DOM Elements ---
const statusEl = document.getElementById('status')!;
const pauseBtn = document.getElementById('pauseBtn')!;
const clearBtn = document.getElementById('clearBtn')!;
const discoBtn = document.getElementById('discoBtn')!;
const gravitySlider = document.getElementById('gravity-slider') as HTMLInputElement;
const dampingSlider = document.getElementById('damping-slider') as HTMLInputElement;
const springSlider = document.getElementById('spring-slider') as HTMLInputElement;
const gravityVal = document.getElementById('gravity-val')!;
const dampingVal = document.getElementById('damping-val')!;
const springVal = document.getElementById('spring-val')!;

const nodeMenu = document.getElementById('node-menu')!;
const closeNodeMenu = document.getElementById('closeNodeMenu')!;
const nodeIdEl = document.getElementById('node-id')!;
const massSlider = document.getElementById('mass-slider') as HTMLInputElement;
const forceSlider = document.getElementById('force-slider') as HTMLInputElement;
const massVal = document.getElementById('mass-val')!;
const forceVal = document.getElementById('force-val')!;

const statEnergy = document.getElementById('stat-energy')!;
const statNodes = document.getElementById('stat-nodes')!;

// --- Global Settings Events ---
gravitySlider.addEventListener('input', (e) => {
  const v = parseFloat((e.target as HTMLInputElement).value);
  gravityVal.innerText = v.toFixed(1);
  network.updateGlobalSettings({ gravity: v });
});
dampingSlider.addEventListener('input', (e) => {
  const v = parseFloat((e.target as HTMLInputElement).value);
  dampingVal.innerText = v.toFixed(1);
  network.updateGlobalSettings({ globalDamping: v });
});
springSlider.addEventListener('input', (e) => {
  const v = parseFloat((e.target as HTMLInputElement).value);
  springVal.innerText = v.toFixed(1);
  network.updateGlobalSettings({ globalSpringK: v });
});
pauseBtn.addEventListener('click', () => {
  const newState = !physics.paused;
  network.updateGlobalSettings({ paused: newState });
  pauseBtn.innerText = newState ? 'Resume' : 'Pause';
});
clearBtn.addEventListener('click', () => {
  network.clearScene();
  lastPlacedId = null;
  placedPendulumsCount = 0;
  statusEl.innerText = 'Scene Cleared.';
});
discoBtn.addEventListener('click', () => {
  if (discoInterval) {
    clearInterval(discoInterval);
    discoInterval = null;
    network.updateGlobalSettings({ gravity: -9.81, globalSpringK: 1.0 });
    gravitySlider.value = '-9.81'; gravityVal.innerText = '-9.8';
    springSlider.value = '1.0'; springVal.innerText = '1.0';
    discoBtn.innerText = 'Disco Mode 🪩';
  } else {
    discoBtn.innerText = 'Stop Disco 🛑';
    discoInterval = setInterval(() => {
      // Wild physics variations
      const newGravity = -5 - Math.random() * 10;
      const newSpring = 0.5 + Math.random() * 2.5;
      network.updateGlobalSettings({ gravity: newGravity, globalSpringK: newSpring });
      gravitySlider.value = newGravity.toString(); gravityVal.innerText = newGravity.toFixed(1);
      springSlider.value = newSpring.toString(); springVal.innerText = newSpring.toFixed(1);
    }, 500);
  }
});

// --- Node Context Menu Events ---
let activeNodeId: string | null = null;

scene.onNodeSelected = (id) => {
  if (id && physics.pendulums.has(id)) {
    activeNodeId = id;
    nodeMenu.classList.add('active');
    const p = physics.pendulums.get(id)!;
    nodeIdEl.innerText = id.substring(0, 8) + '...';
    massSlider.value = p.mass.toString(); massVal.innerText = p.mass.toFixed(1);
    forceSlider.value = p.drivingForce.toString(); forceVal.innerText = p.drivingForce.toFixed(1);
  }
};

closeNodeMenu.addEventListener('click', () => {
  nodeMenu.classList.remove('active');
  activeNodeId = null;
  scene.selectedNodeId = null;
});

massSlider.addEventListener('input', (e) => {
  if (!activeNodeId) return;
  const v = parseFloat((e.target as HTMLInputElement).value);
  massVal.innerText = v.toFixed(1);
  network.updatePendulum(activeNodeId, { mass: v });
});
forceSlider.addEventListener('input', (e) => {
  if (!activeNodeId) return;
  const v = parseFloat((e.target as HTMLInputElement).value);
  forceVal.innerText = v.toFixed(1);
  network.updatePendulum(activeNodeId, { drivingForce: v });
});

// --- Input Spawning ---
const controller = scene.renderer.xr.getController(0);
scene.scene.add(controller);

controller.addEventListener('select', () => {
  if (scene.reticle.visible) {
    const position = new THREE.Vector3();
    position.setFromMatrixPosition(scene.reticle.matrix);

    const id = `p_${clientId}_${placedPendulumsCount++}`;
    const pivot = position.clone();
    pivot.y += 1.0; 
    const bob = position.clone(); 

    network.createPendulum(id, pivot, bob, 1.0, 0.05);

    if (lastPlacedId) {
      network.connectSpring(lastPlacedId, id, 5.0 + Math.random() * 5.0);
    }
    lastPlacedId = id;
    statusEl.innerText = `Placed ${placedPendulumsCount} nodes (AR).`;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'p') {
    const id = `p_${clientId}_${placedPendulumsCount++}`;
    const pivot = new THREE.Vector3((Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4);
    const bob = pivot.clone().sub(new THREE.Vector3(0, 1 + Math.random(), 0));
    
    network.createPendulum(id, pivot, bob, 1.0, 0.05);

    if (lastPlacedId) {
      network.connectSpring(lastPlacedId, id, 10.0);
    }
    lastPlacedId = id;
    statusEl.innerText = `Placed ${placedPendulumsCount} nodes (Desktop).`;
  }
});

// Setup default pendulums if empty after 1s
setTimeout(() => {
  if (physics.pendulums.size === 0) {
    const id1 = `p_${clientId}_init1`;
    const id2 = `p_${clientId}_init2`;
    const id3 = `p_${clientId}_init3`;

    network.createPendulum(id1, new THREE.Vector3(-3, 2, 0), new THREE.Vector3(-3, -2, 0), 1, 0.02);
    network.createPendulum(id2, new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -2, 0), 1, 0.02);
    network.createPendulum(id3, new THREE.Vector3(3, 2, 0), new THREE.Vector3(3, -2, 0), 1, 0.02);

    network.connectSpring(id1, id2, 10.0);
    network.connectSpring(id2, id3, 10.0);
    lastPlacedId = id3;
    placedPendulumsCount = 3;
    statusEl.innerText = `Spawned default pendulums. (Press 'p' for more)`;
  }
}, 1000);

let lastTime = performance.now();

// Animation Loop
scene.renderer.setAnimationLoop((timestamp: number, frame: any) => {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  physics.update(Math.min(dt, 0.05));
  scene.render(timestamp, frame, Math.min(dt, 0.05));

  // Update Stats UI
  statEnergy.innerText = physics.totalKineticEnergy.toFixed(1);
  statNodes.innerText = physics.pendulums.size.toString();
  
  // Update network sync UI
  if (pauseBtn.innerText === 'Resume' && !physics.paused) pauseBtn.innerText = 'Pause';
  if (pauseBtn.innerText === 'Pause' && physics.paused) pauseBtn.innerText = 'Resume';
});
