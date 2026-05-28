import { Vector3 } from 'three';

export interface Pendulum {
  id: string;
  pivot: Vector3;
  bob: Vector3;
  prevBob: Vector3;
  length: number;
  mass: number;
  frequency: number; 
  damping: number;
  drivingForce: number;
}

export interface Spring {
  sourceId: string;
  targetId: string;
  k: number;
  restLength: number;
}

export class PhysicsEngine {
  pendulums: Map<string, Pendulum> = new Map();
  springs: Spring[] = [];
  
  // Global settings
  gravity: number = -9.81;
  globalDamping: number = 1.0; // Multiplier
  globalSpringK: number = 1.0; // Multiplier
  paused: boolean = false;

  time: number = 0;
  totalKineticEnergy: number = 0;

  addPendulum(id: string, pivot: Vector3, bob: Vector3, mass: number, damping: number) {
    const length = pivot.distanceTo(bob);
    this.pendulums.set(id, {
      id,
      pivot: pivot.clone(),
      bob: bob.clone(),
      prevBob: bob.clone(),
      length,
      mass,
      frequency: 1.0,
      damping,
      drivingForce: 0,
    });
  }

  addSpring(sourceId: string, targetId: string, k: number) {
    const p1 = this.pendulums.get(sourceId);
    const p2 = this.pendulums.get(targetId);
    if (!p1 || !p2) return;
    const restLength = p1.bob.distanceTo(p2.bob);
    this.springs.push({ sourceId, targetId, k, restLength });
  }

  update(dt: number) {
    if (this.paused) return;

    this.time += dt;
    const steps = 10;
    const subDt = dt / steps;

    this.totalKineticEnergy = 0;

    for (let i = 0; i < steps; i++) {
      this.step(subDt);
    }
    
    // Calculate stats
    for (const p of this.pendulums.values()) {
      const v = new Vector3().subVectors(p.bob, p.prevBob).length() / dt;
      this.totalKineticEnergy += 0.5 * p.mass * v * v;
    }
  }

  private step(dt: number) {
    const forces = new Map<string, Vector3>();
    const gravityVec = new Vector3(0, this.gravity, 0);

    for (const [id, p] of this.pendulums) {
      // Gravity
      const f = gravityVec.clone().multiplyScalar(p.mass);
      
      // Driving force (sinusoidal push along X axis)
      if (p.drivingForce > 0) {
        f.x += Math.sin(this.time * p.frequency * Math.PI * 2) * p.drivingForce;
      }
      
      forces.set(id, f);
    }

    // Spring forces
    for (const s of this.springs) {
      const p1 = this.pendulums.get(s.sourceId)!;
      const p2 = this.pendulums.get(s.targetId)!;
      
      const dir = new Vector3().subVectors(p2.bob, p1.bob);
      const dist = dir.length();
      if (dist > 0.001) {
        dir.normalize();
        const forceMag = (s.k * this.globalSpringK) * (dist - s.restLength);
        const f = dir.multiplyScalar(forceMag);
        
        forces.get(s.sourceId)!.add(f);
        forces.get(s.targetId)!.sub(f); // equal and opposite
      }
    }

    // Verlet integration & Constraints
    for (const [id, p] of this.pendulums) {
      const f = forces.get(id)!;
      const acc = f.divideScalar(p.mass);
      
      const temp = p.bob.clone();
      const velocity = new Vector3().subVectors(p.bob, p.prevBob);
      
      // Apply damping (individual * global multiplier)
      velocity.multiplyScalar(1.0 - (p.damping * this.globalDamping) * dt); 
      
      p.bob.add(velocity).add(acc.multiplyScalar(dt * dt));
      p.prevBob.copy(temp);

      // Distance constraint to pivot
      const dirToPivot = new Vector3().subVectors(p.bob, p.pivot);
      const dist = dirToPivot.length();
      if (dist > 0.0001) {
        dirToPivot.normalize().multiplyScalar(p.length);
        p.bob.copy(p.pivot).add(dirToPivot);
      }
    }

    // Collision Resolution (Sphere vs Sphere)
    this.resolveCollisions();
  }

  private resolveCollisions() {
    const pendulumsArr = Array.from(this.pendulums.values());
    const restitution = 0.8; // Bounciness

    for (let i = 0; i < pendulumsArr.length; i++) {
      for (let j = i + 1; j < pendulumsArr.length; j++) {
        const p1 = pendulumsArr[i];
        const p2 = pendulumsArr[j];
        
        // Approximate radius based on mass
        const r1 = p1.mass * 0.15; 
        const r2 = p2.mass * 0.15;
        const minDistance = r1 + r2;

        const delta = new Vector3().subVectors(p2.bob, p1.bob);
        const dist = delta.length();

        if (dist < minDistance && dist > 0) {
          // Penetration depth
          const overlap = minDistance - dist;
          const normal = delta.clone().normalize();
          
          // Position correction (push apart based on mass ratio)
          const totalMass = p1.mass + p2.mass;
          const correction1 = normal.clone().multiplyScalar(-(overlap * (p2.mass / totalMass)));
          const correction2 = normal.clone().multiplyScalar((overlap * (p1.mass / totalMass)));
          
          p1.bob.add(correction1);
          p2.bob.add(correction2);

          // Velocity response
          const v1 = new Vector3().subVectors(p1.bob, p1.prevBob);
          const v2 = new Vector3().subVectors(p2.bob, p2.prevBob);
          const relVel = new Vector3().subVectors(v2, v1);
          
          const velAlongNormal = relVel.dot(normal);
          if (velAlongNormal > 0) continue; // Moving apart

          const jImpulse = -(1 + restitution) * velAlongNormal;
          const impulseScalar = jImpulse / (1/p1.mass + 1/p2.mass);
          const impulse = normal.clone().multiplyScalar(impulseScalar);

          // Apply impulse to previous positions to change velocity in Verlet
          p1.prevBob.add(impulse.clone().multiplyScalar(1/p1.mass));
          p2.prevBob.sub(impulse.clone().multiplyScalar(1/p2.mass));
        }
      }
    }
  }
}
