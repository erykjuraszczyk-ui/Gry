import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WORLD_LAYOUT, buildWorldScene } from '../js/world-3d.mjs';

test('3D world creates six islands, portal pairs and five connecting bridges', () => {
  const realms = WORLD_LAYOUT.map((realm, index) => ({ ...realm, unlocked: index === 0 }));
  const built = buildWorldScene(THREE, realms);

  assert.equal(built.scene.isScene, true);
  assert.equal(built.islands.length, 6);
  assert.equal(built.interactive.length, 12);
  assert.deepEqual(
    built.islands.map(island => island.realmId).sort(),
    WORLD_LAYOUT.map(realm => realm.id).sort()
  );

  const ids = [...new Set(built.interactive.map(object => object.userData.realmId))].sort();
  assert.deepEqual(ids, WORLD_LAYOUT.map(realm => realm.id).sort());

  let bridgeCount = 0;
  let meshCount = 0;
  built.scene.traverse(object => {
    if (object.isMesh) meshCount += 1;
    if (object.geometry && object.geometry.type === 'TubeGeometry') bridgeCount += 1;
  });
  assert.equal(bridgeCount, 5);
  assert.ok(meshCount > 50, 'Expected generated terrain, buildings, trees and portals');
});

test('locked portals are visually muted while the starter realm remains active', () => {
  const realms = WORLD_LAYOUT.map((realm, index) => ({ ...realm, unlocked: index === 0 }));
  const built = buildWorldScene(THREE, realms);

  const starterRing = built.islands[0].portals[0];
  const lockedRing = built.islands[1].portals[0];
  assert.ok(starterRing.material.emissiveIntensity > lockedRing.material.emissiveIntensity);
  assert.equal(starterRing.userData.realmId, 'nexus');
  assert.equal(lockedRing.userData.realmId, 'green');
});

test('world layout contains unique IDs and finite mobile-friendly coordinates', () => {
  const ids = WORLD_LAYOUT.map(realm => realm.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(WORLD_LAYOUT.length, 6);
  for (const realm of WORLD_LAYOUT) {
    assert.ok(Number.isFinite(realm.x));
    assert.ok(Number.isFinite(realm.z));
    assert.match(realm.color, /^#[0-9a-f]{6}$/i);
  }
});
