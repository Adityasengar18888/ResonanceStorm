import { io, Socket } from 'socket.io-client';
import { PhysicsEngine } from '../physics/engine';
import { Vector3 } from 'three';

export class NetworkClient {
  socket: Socket;
  physics: PhysicsEngine;

  constructor(physics: PhysicsEngine) {
    this.physics = physics;
    const serverUrl = `http://${window.location.hostname}:3001`;
    this.socket = io(serverUrl);

    this.socket.on('init', (data) => {
      console.log('Connected, initial state:', data);
      
      this.physics.pendulums.clear();
      this.physics.springs = [];

      for (const id in data.pendulums) {
        const p = data.pendulums[id];
        this.physics.addPendulum(p.id, new Vector3(p.pivot.x, p.pivot.y, p.pivot.z), new Vector3(p.bob.x, p.bob.y, p.bob.z), p.mass, p.damping);
        if (p.drivingForce !== undefined) this.physics.pendulums.get(p.id)!.drivingForce = p.drivingForce;
      }

      data.springs.forEach((s: any) => {
        this.physics.addSpring(s.sourceId, s.targetId, s.k);
      });

      if (data.globalSettings) {
        this.physics.gravity = data.globalSettings.gravity ?? -9.81;
        this.physics.globalDamping = data.globalSettings.globalDamping ?? 1.0;
        this.physics.globalSpringK = data.globalSettings.globalSpringK ?? 1.0;
        this.physics.paused = data.globalSettings.paused ?? false;
      }
    });

    this.socket.on('STATE_UPDATE', (message) => {
      const { type, data } = message;
      
      if (type === 'CREATE_PENDULUM') {
        if (!this.physics.pendulums.has(data.id)) {
          this.physics.addPendulum(data.id, new Vector3(data.pivot.x, data.pivot.y, data.pivot.z), new Vector3(data.bob.x, data.bob.y, data.bob.z), data.mass, data.damping);
        }
      } else if (type === 'UPDATE_PENDULUM') {
        const p = this.physics.pendulums.get(data.id);
        if (p) {
          if (data.drivingForce !== undefined) p.drivingForce = data.drivingForce;
          if (data.mass !== undefined) p.mass = data.mass;
        }
      } else if (type === 'CONNECT_SPRING') {
        this.physics.addSpring(data.sourceId, data.targetId, data.k);
      } else if (type === 'CLEAR_SCENE') {
        this.physics.pendulums.clear();
        this.physics.springs = [];
      } else if (type === 'GLOBAL_SETTINGS') {
        Object.assign(this.physics, data);
      }
    });
  }

  createPendulum(id: string, pivot: Vector3, bob: Vector3, mass: number, damping: number) {
    this.physics.addPendulum(id, pivot, bob, mass, damping);
    this.socket.emit('CREATE_PENDULUM', { id, pivot, bob, mass, damping });
  }

  connectSpring(sourceId: string, targetId: string, k: number) {
    this.physics.addSpring(sourceId, targetId, k);
    this.socket.emit('CONNECT_SPRING', { sourceId, targetId, k });
  }

  updatePendulum(id: string, data: any) {
    const p = this.physics.pendulums.get(id);
    if (p) {
      Object.assign(p, data);
      this.socket.emit('UPDATE_PENDULUM', { id, ...data });
    }
  }

  clearScene() {
    this.physics.pendulums.clear();
    this.physics.springs = [];
    this.socket.emit('CLEAR_SCENE');
  }

  updateGlobalSettings(settings: any) {
    Object.assign(this.physics, settings);
    this.socket.emit('GLOBAL_SETTINGS', settings);
  }
}
