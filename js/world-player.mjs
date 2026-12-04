import * as THREE from 'three';

const PLAYER_SPEED = 4.2;
const JUMP_SPEED = 5.2;
const PLAYER_RADIUS = 0.28;

function material(color, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function createPlayerCharacter(THREERef = THREE) {
  const root = new THREERef.Group();
  root.name = 'KronikiExplorer';
  root.userData.kind = 'player';

  const cloth = material(0x2d83ad, 0.65, 0.12);
  const trim = material(0xf0c46e, 0.5, 0.25);
  const skin = material(0xe4b58e);
  const dark = material(0x233448);

  const torso = new THREERef.Mesh(new THREERef.CapsuleGeometry(0.31, 0.58, 3, 7), cloth);
  torso.position.y = 0.91;
  root.add(torso);

  const head = new THREERef.Mesh(new THREERef.SphereGeometry(0.25, 10, 8), skin);
  head.position.y = 1.53;
  root.add(head);

  const hood = new THREERef.Mesh(new THREERef.SphereGeometry(0.275, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58), trim);
  hood.position.y = 1.59;
  hood.rotation.x = -0.15;
  root.add(hood);

  const backpack = new THREERef.Mesh(new THREERef.BoxGeometry(0.42, 0.48, 0.2), dark);
  backpack.position.set(0, 0.95, -0.28);
  root.add(backpack);

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREERef.Mesh(new THREERef.CapsuleGeometry(0.09, 0.34, 2, 5), cloth);
    arm.position.set(side * 0.39, 0.99, 0);
    arm.rotation.z = side * -0.12;
    root.add(arm);
    arms.push(arm);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREERef.Mesh(new THREERef.CapsuleGeometry(0.105, 0.34, 2, 5), dark);
    leg.position.set(side * 0.15, 0.34, 0);
    root.add(leg);
    legs.push(leg);
  }

  root.userData.parts = { torso, head, arms, legs };
  root.position.set(0, 0.72, 0);
  return root;
}

export function isWalkablePosition(x, z, islands, radius = 2.25, bridgeWidth = 0.72) {
  for (const island of islands) {
    const dx = x - island.position.x;
    const dz = z - island.position.z;
    if (dx * dx + dz * dz <= radius * radius) return true;
  }

  if (!islands.length) return false;
  const origin = islands.find(island => island.realmId === 'nexus') || islands[0];
  for (const island of islands) {
    if (island === origin) continue;
    const ax = origin.position.x;
    const az = origin.position.z;
    const bx = island.position.x;
    const bz = island.position.z;
    const vx = bx - ax;
    const vz = bz - az;
    const lengthSq = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / lengthSq));
    const px = ax + t * vx;
    const pz = az + t * vz;
    if ((x - px) ** 2 + (z - pz) ** 2 <= bridgeWidth * bridgeWidth) return true;
  }
  return false;
}

function makeArtifacts(THREERef, world, islands) {
  const artifacts = [];
  const colors = [0x6ce3df, 0xf0c46e, 0xb995f3, 0x7be0a4, 0xff9a70, 0x8bb7ff];
  islands.forEach((island, index) => {
    const angle = index * 1.7 + 0.8;
    const radius = index === 0 ? 1.42 : 1.25;
    const x = island.position.x + Math.cos(angle) * radius;
    const z = island.position.z + Math.sin(angle) * radius;
    const group = new THREERef.Group();
    group.position.set(x, island.group.position.y + 0.96, z);
    group.userData.artifactId = 'memory-' + island.realmId;
    const gem = new THREERef.Mesh(
      new THREERef.OctahedronGeometry(0.25, 0),
      new THREERef.MeshStandardMaterial({
        color: colors[index % colors.length],
        emissive: colors[index % colors.length],
        emissiveIntensity: 0.8,
        metalness: 0.28,
        roughness: 0.2
      })
    );
    gem.rotation.y = Math.PI / 4;
    group.add(gem);
    const halo = new THREERef.Mesh(
      new THREERef.TorusGeometry(0.36, 0.025, 5, 18),
      new THREERef.MeshBasicMaterial({ color: colors[index % colors.length], transparent: true, opacity: 0.72 })
    );
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
    world.add(group);
    artifacts.push({ id: group.userData.artifactId, group, collected: false, baseY: group.position.y });
  });
  return artifacts;
}

export function createExplorer({ THREE: THREERef = THREE, built, camera, controls, renderer, mount, api, onStatus, onPosition }) {
  const player = createPlayerCharacter(THREERef);
  built.scene.add(player);
  const artifacts = makeArtifacts(THREERef, built.world, built.islands);
  const keys = new Set();
  const input = { x: 0, y: 0, jump: false };
  let velocityY = 0;
  let grounded = true;
  let jumpQueued = false;
  let lastArtifactCount = api.artifactCount();
  for (const artifact of artifacts) {
    if (api.hasArtifact(artifact.id)) {
      artifact.collected = true;
      artifact.group.visible = false;
    }
  }
  let lastPortal = null;
  let destroyed = false;
  let joystickPointer = null;
  let networkElapsed = 0;

  const overlay = document.createElement('div');
  overlay.className = 'explorer-controls';
  overlay.innerHTML = '<div class="explorer-left"><div class="explorer-joystick" role="application" aria-label="Joystick ruchu"><span class="joystick-knob"></span></div></div><div class="explorer-right"><button type="button" class="explorer-action explorer-jump" aria-label="Skocz">↑<small>SKOK</small></button><button type="button" class="explorer-action explorer-interact" aria-label="Wejdź w interakcję" disabled>◎<small>AKCJA</small></button></div><div class="explorer-hud"><span class="explorer-artifact-count">◇ 0/6</span><span class="explorer-hint">WASD / joystick • skok • podejdź do portalu</span></div>';
  mount.appendChild(overlay);

  const joystick = overlay.querySelector('.explorer-joystick');
  const knob = overlay.querySelector('.joystick-knob');
  const jumpButton = overlay.querySelector('.explorer-jump');
  const interactButton = overlay.querySelector('.explorer-interact');
  const countLabel = overlay.querySelector('.explorer-artifact-count');
  const hint = overlay.querySelector('.explorer-hint');

  function updateJoystick(event) {
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;
    const max = rect.width * 0.34;
    const length = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, max / length);
    const nx = dx * scale;
    const ny = dy * scale;
    input.x = nx / max;
    input.y = -ny / max;
    knob.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
  }

  function joystickDown(event) {
    event.preventDefault();
    joystickPointer = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
  }

  function joystickMove(event) {
    if (event.pointerId === joystickPointer) updateJoystick(event);
  }

  function joystickUp(event) {
    if (event.pointerId !== joystickPointer) return;
    joystickPointer = null;
    input.x = 0;
    input.y = 0;
    knob.style.transform = 'translate(0,0)';
  }

  function keyDown(event) {
    const key = event.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
      keys.add(key);
    }
    if (key === ' ' || key === 'shift') jumpQueued = true;
    if (key === 'e' || key === 'enter') interact();
  }

  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function jump() {
    jumpQueued = true;
  }

  function nearestPortal() {
    let nearest = null;
    let distance = Infinity;
    for (const island of built.islands) {
      const dx = player.position.x - island.position.x;
      const dz = player.position.z - (island.position.z + 1.82);
      const current = Math.hypot(dx, dz);
      if (current < distance) {
        distance = current;
        nearest = island.realmId;
      }
    }
    return distance < 1.65 ? nearest : null;
  }

  function interact() {
    if (lastPortal) {
      const realm = api.listRealms().find(item => item.id === lastPortal);
      if (realm && api.isUnlocked(lastPortal)) {
        api.openRealm(lastPortal);
        return;
      }
      if (realm) onStatus('🔒 ' + realm.name + ' — ukończ ' + realm.unlock + ' rozdziałów.');
    }
  }

  function update(delta, elapsed) {
    if (destroyed) return;
    const forward = Math.max(-1, Math.min(1, input.y + (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0)));
    const strafe = Math.max(-1, Math.min(1, input.x + (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0)));
    const magnitude = Math.hypot(strafe, forward);
    const moving = magnitude > 0.08;
    if (moving) {
      const direction = new THREERef.Vector3(strafe, 0, -forward).normalize();
      const cameraForward = new THREERef.Vector3();
      camera.getWorldDirection(cameraForward);
      const yaw = Math.atan2(cameraForward.x, -cameraForward.z);
      const rotated = new THREERef.Vector3(
        direction.x * Math.cos(yaw) - direction.z * Math.sin(yaw),
        0,
        direction.x * Math.sin(yaw) + direction.z * Math.cos(yaw)
      );
      const step = PLAYER_SPEED * Math.min(delta, 0.05);
      const nextX = player.position.x + rotated.x * step;
      const nextZ = player.position.z + rotated.z * step;
      if (isWalkablePosition(nextX, player.position.z, built.islands)) player.position.x = nextX;
      if (isWalkablePosition(player.position.x, nextZ, built.islands)) player.position.z = nextZ;
      player.rotation.y = Math.atan2(rotated.x, rotated.z);
    }

    const onGround = built.islands.some(island =>
      Math.hypot(player.position.x - island.position.x, player.position.z - island.position.z) < 2.15
    ) || isWalkablePosition(player.position.x, player.position.z, built.islands, 1.95, 0.72);

    if (jumpQueued && grounded) {
      velocityY = JUMP_SPEED;
      grounded = false;
    }
    jumpQueued = false;
    if (!grounded) {
      velocityY -= 13.5 * Math.min(delta, 0.05);
      player.position.y += velocityY * Math.min(delta, 0.05);
      if (onGround && player.position.y <= 0.72) {
        player.position.y = 0.72;
        velocityY = 0;
        grounded = true;
      }
      if (!onGround && player.position.y < -2) {
        player.position.set(0, 0.72, 0);
        velocityY = 0;
        grounded = true;
        onStatus('Powrót na bezpieczną platformę.');
      }
    } else {
      player.position.y = 0.72 + (moving ? Math.abs(Math.sin(elapsed * 11)) * 0.035 : 0);
    }

    const parts = player.userData.parts;
    const stride = moving && grounded ? Math.sin(elapsed * 10) * 0.48 : 0;
    parts.legs[0].rotation.x = stride;
    parts.legs[1].rotation.x = -stride;
    parts.arms[0].rotation.x = -stride * 0.65;
    parts.arms[1].rotation.x = stride * 0.65;

    for (const artifact of artifacts) {
      if (artifact.collected) continue;
      artifact.group.position.y = artifact.baseY + Math.sin(elapsed * 2 + artifact.baseY) * 0.12;
      artifact.group.rotation.y += delta * 0.8;
      if (player.position.distanceTo(artifact.group.position) < 0.9) {
        artifact.collected = true;
        artifact.group.visible = false;
        lastArtifactCount += 1;
        countLabel.textContent = '◇ ' + lastArtifactCount + '/6';
        api.collectArtifact(artifact.id);
        onStatus('Zebrano kryształ pamięci! +' + 10 + ' monet');
      }
    }

    lastPortal = nearestPortal();
    interactButton.disabled = !lastPortal;
    interactButton.classList.toggle('available', Boolean(lastPortal));
    if (lastPortal) {
      const realm = api.listRealms().find(item => item.id === lastPortal);
      hint.textContent = realm && realm.unlocked ? 'Dotknij AKCJA lub naciśnij E, aby wejść.' : 'Portal zablokowany — ukończ rozdziały kampanii.';
    } else {
      hint.textContent = 'WASD / joystick • skok • znajdź kryształy';
    }

    networkElapsed += delta;
    if (onPosition && networkElapsed >= 0.1) {
      networkElapsed = 0;
      onPosition(player.position.x, player.position.z, player.rotation.y);
    }

    const target = new THREERef.Vector3(player.position.x, player.position.y + 1.0, player.position.z);
    controls.target.lerp(target, 1 - Math.exp(-5 * delta));
    const desired = new THREERef.Vector3(player.position.x, player.position.y + 5.2, player.position.z + 8.6);
    camera.position.lerp(desired, 1 - Math.exp(-3.2 * delta));
    controls.update();
  }

  joystick.addEventListener('pointerdown', joystickDown);
  joystick.addEventListener('pointermove', joystickMove);
  joystick.addEventListener('pointerup', joystickUp);
  joystick.addEventListener('pointercancel', joystickUp);
  jumpButton.addEventListener('pointerdown', jump);
  interactButton.addEventListener('click', interact);
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);

  onStatus('Eksplorator gotowy. Steruj joystickiem lub klawiszami WASD, zbieraj kryształy i odkrywaj portale.');

  return {
    player,
    artifacts,
    update,
    dispose() {
      if (destroyed) return;
      destroyed = true;
      joystick.removeEventListener('pointerdown', joystickDown);
      joystick.removeEventListener('pointermove', joystickMove);
      joystick.removeEventListener('pointerup', joystickUp);
      joystick.removeEventListener('pointercancel', joystickUp);
      jumpButton.removeEventListener('pointerdown', jump);
      interactButton.removeEventListener('click', interact);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      overlay.remove();
      built.scene.remove(player);
      for (const artifact of artifacts) {
        built.world.remove(artifact.group);
        artifact.group.traverse(object => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) object.material.dispose();
        });
      }
      player.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) object.material.dispose();
      });
    }
  };
}
