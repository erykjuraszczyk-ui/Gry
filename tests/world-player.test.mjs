import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPlayerCharacter, isWalkablePosition } from '../js/world-player.mjs';

const islands = [
  { realmId: 'nexus', position: new THREE.Vector3(0, 0.22, 0) },
  { realmId: 'green', position: new THREE.Vector3(-9.5, 0.22, 6.5) },
  { realmId: 'rail', position: new THREE.Vector3(9.5, 0.22, 6.5) }
];

test('explorer character is a procedural 3D model with animated body parts', () => {
  const player = createPlayerCharacter(THREE);
  assert.equal(player.userData.kind, 'player');
  assert.equal(player.userData.parts.legs.length, 2);
  assert.equal(player.userData.parts.arms.length, 2);
  assert.ok(player.children.length >= 7);
  assert.equal(player.position.y, 0.72);
});

test('movement bounds allow island platforms and block the void', () => {
  assert.equal(isWalkablePosition(0, 0, islands), true);
  assert.equal(isWalkablePosition(-9.5, 6.5, islands), true);
  assert.equal(isWalkablePosition(4.5, 3.25, islands), false);
  assert.equal(isWalkablePosition(30, 30, islands), false);
});

test('movement bounds allow the bridge corridor between central and green islands', () => {
  assert.equal(isWalkablePosition(-4.75, 3.25, islands), true);
  assert.equal(isWalkablePosition(-4.75, 4.2, islands), false);
});
