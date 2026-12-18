// Camera rig: over-the-shoulder on foot, chase or cockpit in vehicles, with wall
// avoidance, aim zoom, speed-based FOV and screen shake.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createCameraRig(G) {
  const { camera, pl } = G;
  const tmp = V();
  G.camDist = 3.2;
  function update(dt) {
    const ride = G.ride, I = G.input;
    const dir = V(-Math.sin(pl.yaw) * Math.cos(pl.pitch), Math.sin(pl.pitch), -Math.cos(pl.yaw) * Math.cos(pl.pitch));
    const right = V(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
    const cockpit = ride && G.vehicles.camMode === 'cockpit';
    let fov = 65;
    if (cockpit) {
      const s = ride.def.seat;
      ride.obj.updateMatrixWorld();
      camera.position.copy(V(s[0], s[1], s[2]).applyMatrix4(ride.obj.matrixWorld));
      G.camDist = 0.4;
      if (ride.kind === 'jet') { // look along the nose, rolled with the aircraft
        camera.quaternion.copy(ride.obj.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI));
        camera.rotateX(-0.06);
      } else camera.lookAt(V().copy(camera.position).add(dir));
      fov = ride.kind === 'jet' ? 75 : 72;
    } else {
      const pivot = ride ? V().copy(ride.obj.position).add(V(0, ride.def.pivot, 0))
        : V().copy(pl.pos).add(V(0, 1.62 - 0.45 * pl.crouchK + (pl.chute ? 1 : 0), 0)).addScaledVector(right, I.aiming ? 0.55 : 0.62);
      let want = ride ? ride.def.cam + (ride.kind === 'jet' ? Math.min(8, ride.speed * 0.05) : 0) : I.aiming ? 1.5 : pl.chute ? 6 : 3.2;
      const back = new THREE.Ray(pivot, V().copy(dir).negate());
      for (const b of G.boxes) if (back.intersectBox(b, tmp)) want = Math.min(want, Math.max(0.6, pivot.distanceTo(tmp) - 0.25));
      const camY = pivot.y - dir.y * want; if (camY < 0.3) want = Math.min(want, (pivot.y - 0.3) / Math.max(0.01, dir.y)); // stay above ground
      G.camDist += (want - G.camDist) * Math.min(1, dt * 10);
      camera.position.copy(pivot).addScaledVector(dir, -G.camDist);
      camera.lookAt(V().copy(pivot).addScaledVector(dir, 20));
      const b = G.player.slot.b;
      fov = ride ? (ride.kind === 'jet' ? 66 + Math.min(14, ride.speed * 0.08) : 68) : I.aiming ? 65 / b.zoom : 65;
    }
    const scoped = !ride && I.aiming && G.player.slot.b.scope && !G.pl.dead;
    if (scoped !== G.scoped) { G.scoped = scoped; document.getElementById('hScope').classList.toggle('on', scoped); if (!ride) G.me.holder.visible = !scoped; }
    if (G.fx.shake > 0) { camera.position.add(V((Math.random() - 0.5) * G.fx.shake, (Math.random() - 0.5) * G.fx.shake, 0)); G.fx.shake = Math.max(0, G.fx.shake - dt * 1.5); }
    if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix(); }
  }
  return { update };
}
