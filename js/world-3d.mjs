import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createExplorer, createPlayerCharacter } from './world-player.mjs';

export const WORLD_LAYOUT = Object.freeze([
  Object.freeze({ id: 'nexus', name: 'Biblioteka Centralna', icon: '🏛️', x: 0, z: 0, color: '#f1c36d', unlock: 0 }),
  Object.freeze({ id: 'green', name: 'Szmaragdowa Dolina', icon: '🌳', x: -9.5, z: 6.5, color: '#5bd29a', unlock: 1 }),
  Object.freeze({ id: 'rail', name: 'Kolejowe Rubieże', icon: '🚂', x: 9.5, z: 6.5, color: '#6cb9ec', unlock: 2 }),
  Object.freeze({ id: 'shapes', name: 'Świątynia Kształtów', icon: '🧩', x: -9.5, z: -6.5, color: '#bb91ed', unlock: 4 }),
  Object.freeze({ id: 'arena', name: 'Arena Żywiołów', icon: '⚡', x: 9.5, z: -6.5, color: '#ee8d65', unlock: 6 }),
  Object.freeze({ id: 'tower', name: 'Wieża Mistrzów', icon: '🏰', x: 0, z: -12, color: '#87a8e8', unlock: 9 })
]);

const WORLD_COLORS = Object.freeze({
  sky: 0x0b1626,
  land: 0x25445a,
  bridge: 0x84b9d1
});

function createMaterial(THREE, color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.08,
    ...extra
  });
}

function addMesh(THREE, parent, geometry, material, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function addTree(THREE, parent, x, z, tint, size = 1) {
  const trunk = createMaterial(THREE, 0x75513b);
  const leaves = createMaterial(THREE, tint, { roughness: 0.9 });
  addMesh(THREE, parent, new THREE.CylinderGeometry(0.09, 0.13, 0.55 * size, 5), trunk,
    [x, 0.83 * size, z], [1, 1, 1]);
  const crown = addMesh(THREE, parent, new THREE.ConeGeometry(0.46 * size, 1.05 * size, 6), leaves,
    [x, 1.45 * size, z], [1, 1, 1]);
  crown.rotation.y = 0.3;
}

function addLibrary(THREE, parent, color) {
  const wall = createMaterial(THREE, 0xd9c69e, { roughness: 0.72 });
  const roof = createMaterial(THREE, color, { roughness: 0.45, metalness: 0.2 });
  const trim = createMaterial(THREE, 0x6a4b36);
  addMesh(THREE, parent, new THREE.BoxGeometry(1.85, 1.3, 1.5), wall, [0, 1.28, -0.15]);
  addMesh(THREE, parent, new THREE.ConeGeometry(1.32, 1.18, 4), roof, [0, 2.52, -0.15]).rotation.y = Math.PI / 4;
  addMesh(THREE, parent, new THREE.BoxGeometry(0.35, 0.78, 0.08), trim, [0, 1.02, 0.64]);
  for (const x of [-0.62, 0.62]) {
    addMesh(THREE, parent, new THREE.BoxGeometry(0.19, 0.48, 0.08), trim, [x, 1.45, 0.64]);
    addMesh(THREE, parent, new THREE.BoxGeometry(0.09, 0.35, 0.09), roof, [x, 1.45, 0.7]);
  }
  for (const x of [-0.82, 0.82]) {
    addMesh(THREE, parent, new THREE.CylinderGeometry(0.18, 0.2, 1.9, 7), wall, [x, 1.55, -0.15]);
    addMesh(THREE, parent, new THREE.ConeGeometry(0.33, 0.6, 6), roof, [x, 2.8, -0.15]);
  }
}

function addTemple(THREE, parent, color, index) {
  const stone = createMaterial(THREE, 0xb9c3cf);
  const accent = createMaterial(THREE, color, { metalness: 0.3, roughness: 0.42 });
  const height = 1 + (index % 3) * 0.22;
  addMesh(THREE, parent, new THREE.BoxGeometry(1.45, height, 1.25), stone, [0, 0.8 + height / 2, -0.2]);
  addMesh(THREE, parent, new THREE.ConeGeometry(1.0, 0.82, 5), accent, [0, 1.5 + height, -0.2]);
  for (let i = 0; i < 3; i += 1) {
    const x = -0.52 + i * 0.52;
    addMesh(THREE, parent, new THREE.BoxGeometry(0.12, 0.62, 0.08), accent, [x, 0.95, 0.44]);
  }
}

function addPortal(THREE, parent, realm) {
  const tint = new THREE.Color(realm.color || '#f1c36d');
  const unlocked = realm.unlocked !== false;
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: unlocked ? tint : new THREE.Color('#647080'),
    emissive: unlocked ? tint : new THREE.Color('#202a38'),
    emissiveIntensity: unlocked ? 1.25 : 0.12,
    metalness: 0.55,
    roughness: 0.24
  });
  const ring = addMesh(THREE, parent, new THREE.TorusGeometry(0.78, 0.13, 8, 24), ringMaterial,
    [0, 1.42, 1.82]);
  ring.userData.realmId = realm.id;
  ring.userData.interactive = true;

  const coreMaterial = new THREE.MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity: unlocked ? 0.18 : 0.04,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const core = addMesh(THREE, parent, new THREE.CircleGeometry(0.69, 24), coreMaterial,
    [0, 1.42, 1.79]);
  core.userData.realmId = realm.id;
  core.userData.interactive = true;

  const foot = createMaterial(THREE, 0x273a4d, { metalness: 0.5 });
  addMesh(THREE, parent, new THREE.CylinderGeometry(0.9, 1.0, 0.16, 8), foot,
    [0, 0.62, 1.78]);
  return [ring, core];
}

function addIsland(THREE, world, realm, index) {
  const group = new THREE.Group();
  const fallback = WORLD_LAYOUT.find(item => item.id === realm.id) || WORLD_LAYOUT[0];
  const x = Number.isFinite(realm.x3d) ? realm.x3d : fallback.x;
  const z = Number.isFinite(realm.z3d) ? realm.z3d : fallback.z;
  group.position.set(x, 0.22 + (index % 2) * 0.18, z);
  group.userData.realmId = realm.id;
  group.userData.floatOffset = index * 0.75;
  world.add(group);

  const grass = createMaterial(THREE, realm.unlocked === false ? 0x52616a : 0x527a69, { roughness: 0.95 });
  const rock = createMaterial(THREE, 0x44576b, { roughness: 0.96 });
  const rim = createMaterial(THREE, realm.color || fallback.color, { metalness: 0.18, roughness: 0.65 });

  addMesh(THREE, group, new THREE.DodecahedronGeometry(2.65, 1), rock, [0, -0.18, 0], [1.06, 0.58, 0.96]);
  addMesh(THREE, group, new THREE.CylinderGeometry(2.48, 2.68, 0.62, 9, 1), grass, [0, 0.35, 0]);
  addMesh(THREE, group, new THREE.TorusGeometry(2.48, 0.075, 5, 28), rim, [0, 0.68, 0]).rotation.x = Math.PI / 2;

  if (realm.id === 'nexus') addLibrary(THREE, group, rim.color);
  else addTemple(THREE, group, rim.color, index);

  const treeTint = realm.id === 'green' ? 0x4ea96e : 0x4f9a80;
  addTree(THREE, group, -1.55, -0.75, treeTint, 0.78);
  addTree(THREE, group, 1.45, -0.95, treeTint, 0.92);
  if (realm.id !== 'nexus') {
    addTree(THREE, group, -1.7, 0.45, treeTint, 0.68);
  }

  const portals = addPortal(THREE, group, realm);
  return { group, portals, realmId: realm.id, position: new THREE.Vector3(x, group.position.y, z) };
}

function addBridge(THREE, world, from, to, unlocked) {
  const start = from.clone().setY(0.35);
  const end = to.clone().setY(0.35);
  const control = start.clone().add(end).multiplyScalar(0.5);
  control.y = 1.35;
  const curve = new THREE.QuadraticBezierCurve3(start, control, end);
  const geometry = new THREE.TubeGeometry(curve, 18, 0.085, 5, false);
  const material = new THREE.MeshStandardMaterial({
    color: unlocked ? WORLD_COLORS.bridge : 0x475765,
    emissive: unlocked ? 0x1d526c : 0x101923,
    emissiveIntensity: unlocked ? 0.45 : 0.08,
    roughness: 0.4,
    metalness: 0.28
  });
  addMesh(THREE, world, geometry, material);
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  const walkway = addMesh(
    THREE,
    world,
    new THREE.BoxGeometry(length, 0.14, 1.05),
    createMaterial(THREE, unlocked ? 0x71899a : 0x465564, { roughness: 0.82 }),
    [(start.x + end.x) / 2, 0.58, (start.z + end.z) / 2]
  );
  walkway.rotation.y = -Math.atan2(dz, dx);
}

function addStars(THREE, scene) {
  const count = 240;
  const positions = new Float32Array(count * 3);
  let seed = 19371;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (next() - 0.5) * 62;
    positions[i * 3 + 1] = 4 + next() * 22;
    positions[i * 3 + 2] = (next() - 0.5) * 54;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xd6e8ff, size: 0.075, transparent: true, opacity: 0.68 });
  scene.add(new THREE.Points(geometry, material));
}

export function buildWorldScene(THREERef = THREE, realms = WORLD_LAYOUT) {
  const scene = new THREERef.Scene();
  scene.background = new THREERef.Color(WORLD_COLORS.sky);
  scene.fog = new THREERef.FogExp2(WORLD_COLORS.sky, 0.012);

  const hemisphere = new THREERef.HemisphereLight(0xb9d8fa, 0x263344, 2.0);
  scene.add(hemisphere);
  const keyLight = new THREERef.DirectionalLight(0xffdfae, 2.25);
  keyLight.position.set(-7, 16, 10);
  scene.add(keyLight);
  const fillLight = new THREERef.PointLight(0x5d9ee5, 28, 42, 2);
  fillLight.position.set(0, 7, -7);
  scene.add(fillLight);

  const world = new THREERef.Group();
  scene.add(world);
  const islandRecords = realms.map((realm, index) => addIsland(THREERef, world, realm, index));
  const central = islandRecords.find(item => item.realmId === 'nexus') || islandRecords[0];
  for (const island of islandRecords) {
    if (island === central) continue;
    const realm = realms.find(item => item.id === island.realmId);
    addBridge(THREERef, world, central.position, island.position, !realm || realm.unlocked !== false);
  }
  addStars(THREERef, scene);

  const interactive = islandRecords.flatMap(item => item.portals);
  return { scene, world, islands: islandRecords, interactive };
}

function realmById(realms, id) {
  return realms.find(realm => realm.id === id);
}

function bootWorld() {
  const mount = document.getElementById('world3dCanvas');
  if (!mount || mount.dataset.mounted === 'true') return;
  mount.dataset.mounted = 'true';

  const status = document.getElementById('world3dStatus');
  const panel = mount.closest('.world3d-panel');
  const api = window.KronikiWorldAPI;
  if (!api) {
    if (status) status.textContent = 'Nie udało się odczytać danych świata. Użyj mapy 2D poniżej.';
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
      stencil: false,
      depth: true
    });
  } catch {
    if (status) status.textContent = 'Urządzenie lub przeglądarka nie udostępnia WebGL. Dostępna jest mapa 2D.';
    return;
  }

  const realms = api.listRealms();
  const worldData = realms.map(realm => {
    const fallback = WORLD_LAYOUT.find(item => item.id === realm.id) || WORLD_LAYOUT[0];
    return { ...fallback, ...realm, color: fallback.color };
  });
  const built = buildWorldScene(THREE, worldData);
  const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 100);
  camera.position.set(0, 5.2, 8.6);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute('aria-label', 'Interaktywna trójwymiarowa mapa sześciu krain Kronik Półki');
  renderer.domElement.setAttribute('role', 'img');
  mount.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.7, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.24;
  controls.minDistance = 4.5;
  controls.maxDistance = 13;
  controls.minPolarAngle = 0.72;
  controls.maxPolarAngle = 1.48;
  controls.update();

  const remotePlayers = new Map();
  let onlineWorldJoined = false;
  function upsertRemotePlayer(data) {
    if (!data || typeof data.id !== 'string' || !Number.isFinite(data.x) || !Number.isFinite(data.z) || !Number.isFinite(data.yaw)) return;
    let entry = remotePlayers.get(data.id);
    if (!entry) {
      const avatar = createPlayerCharacter(THREE);
      avatar.scale.setScalar(0.88);
      avatar.position.set(data.x, 0.72, data.z);
      built.scene.add(avatar);
      entry = { avatar, target: new THREE.Vector3(data.x, 0.72, data.z), yaw: data.yaw };
      remotePlayers.set(data.id, entry);
    }
    entry.target.set(data.x, 0.72, data.z);
    entry.yaw = data.yaw;
  }
  function removeRemotePlayer(id) {
    const entry = remotePlayers.get(id);
    if (!entry) return;
    built.scene.remove(entry.avatar);
    entry.avatar.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    remotePlayers.delete(id);
  }
  const unsubscribeOnline = window.KronikiOnlineWorld?.subscribe(message => {
    if (message.type === 'world.snapshot') {
      for (const id of remotePlayers.keys()) removeRemotePlayer(id);
      for (const player of (Array.isArray(message.players) ? message.players : [])) upsertRemotePlayer(player);
    } else if (message.type === 'world.player.join' || message.type === 'world.player.move') {
      upsertRemotePlayer(message.player);
    } else if (message.type === 'world.player.left') {
      removeRemotePlayer(message.playerId);
    } else if (message.type === 'world.reset') {
      onlineWorldJoined = false;
      for (const id of remotePlayers.keys()) removeRemotePlayer(id);
    }
  });
  const explorer = createExplorer({
    THREE, built, camera, controls, renderer, mount, api, onStatus: showRealmStatus,
    onPosition: (x, z, yaw) => window.KronikiOnlineWorld?.move(x, z, yaw)
  });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerStart = null;
  let animationId = 0;
  let disposed = false;

  function resize() {
    if (disposed) return;
    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(300, mount.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function showRealmStatus(message) {
    if (status) status.textContent = message;
  }

  function selectRealm(id) {
    const realm = realmById(worldData, id);
    if (!realm) return;
    if (!api.isUnlocked(id)) {
      showRealmStatus('🔒 ' + realm.name + ' — ukończ ' + realm.unlock + ' rozdziałów, aby otworzyć tę krainę.');
      return;
    }
    api.openRealm(id);
  }

  function onPointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!pointerStart) return;
    const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    pointerStart = null;
    if (moved > 7) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(built.interactive, false);
    const hit = hits.find(item => item.object.userData.realmId);
    if (hit) selectRealm(hit.object.userData.realmId);
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const resizeObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(resize)
    : null;
  if (resizeObserver) resizeObserver.observe(mount);
  else window.addEventListener('resize', resize);
  resize();

  const clock = new THREE.Clock();
  function animate() {
    if (disposed) return;
    animationId = window.requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    explorer.update(delta, elapsed);
    for (const entry of remotePlayers.values()) {
      entry.avatar.position.lerp(entry.target, 1 - Math.exp(-12 * delta));
      entry.avatar.rotation.y = entry.yaw;
    }
    for (const island of built.islands) {
      island.group.position.y = 0.22 + Math.sin(elapsed * 0.62 + island.group.userData.floatOffset) * 0.14;
      for (const portal of island.portals) {
        if (portal.geometry.type === 'TorusGeometry') {
          portal.rotation.z = Math.sin(elapsed * 0.85 + island.group.userData.floatOffset) * 0.045;
        }
      }
    }
    controls.update();
    renderer.render(built.scene, camera);
  }
  animate();

  function resetView() {
    camera.position.set(explorer.player.position.x, explorer.player.position.y + 5.2, explorer.player.position.z + 8.6);
    controls.target.set(explorer.player.position.x, explorer.player.position.y + 1.0, explorer.player.position.z);
    controls.update();
  }

  function joinOnline() {
    if (onlineWorldJoined) return;
    const sent = window.KronikiOnlineWorld?.enter(explorer.player.position.x, explorer.player.position.z, explorer.player.rotation.y);
    onlineWorldJoined = Boolean(sent);
  }
  window.KronikiWorld3D = { resetView, joinOnline };

  function dispose() {
    if (disposed) return;
    disposed = true;
    window.cancelAnimationFrame(animationId);
    if (resizeObserver) resizeObserver.disconnect();
    else window.removeEventListener('resize', resize);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    window.KronikiOnlineWorld?.leave();
    if (typeof unsubscribeOnline === 'function') unsubscribeOnline();
    for (const id of remotePlayers.keys()) removeRemotePlayer(id);
    explorer.dispose();
    controls.dispose();
    built.scene.traverse(object => {
      if (object.geometry && typeof object.geometry.dispose === 'function') object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => material.dispose());
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
    if (window.KronikiWorld3D && window.KronikiWorld3D.resetView === resetView) {
      delete window.KronikiWorld3D;
    }
  }

  mount._world3dDispose = dispose;
  if (panel) panel.classList.add('world3d-ready');
  showRealmStatus('Przeciągnij scenę, aby obracać. Szczypanie lub kółko myszy przybliża. Wybierz świecący portal.');
}

let activeMount = null;

function refreshWorldMount() {
  const mount = document.getElementById('world3dCanvas');
  if (activeMount && activeMount !== mount) {
    if (activeMount._world3dDispose) activeMount._world3dDispose();
    activeMount = null;
  }
  if (mount && mount !== activeMount) {
    activeMount = mount;
    mount.setAttribute('data-world3d-active', 'true');
    bootWorld();
  }
}

if (typeof document !== 'undefined') {
  const app = document.getElementById('app');
  if (app && typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(refreshWorldMount);
    observer.observe(app, { childList: true, subtree: true });
  }
  refreshWorldMount();
}
