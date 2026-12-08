import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GameEvents } from '../game/GameEvents';
import type { RoomId } from '../game/types';
import { RoomGraph } from '../world/RoomGraph';
import { EnemyPathfinding, isValidPath } from '../enemies/EnemyPathfinding';
import { DoorController } from '../office/DoorController';
import { DifficultyManager } from '../systems/DifficultyManager';
import { AttackManager } from '../systems/AttackManager';
import { PowerFailureController } from '../systems/PowerFailureController';
import type { Office } from '../office/Office';
import type { Enemy } from '../enemies/Enemy';

const deterministic = () => 0.4;

describe('Room graph and pathfinding', () => {
  it('validates the restaurant graph and keeps both office corners reachable', () => {
    const graph = new RoomGraph();
    const validation = graph.validate();
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
    expect(graph.areConnected('west_corner', 'west_hall')).toBe(true);
    expect(graph.areConnected('east_corner', 'east_hall')).toBe(true);
    expect(graph.areConnected('main_stage', 'west_corner')).toBe(false);
    expect(graph.path('main_stage', 'east_corner').length).toBeGreaterThan(1);
  });

  it('rejects paths that skip a wall or use a non-existent doorway', () => {
    const graph = new RoomGraph();
    expect(isValidPath(graph, ['kitchen', 'storage'])).toBe(false);
    expect(isValidPath(graph, ['main_stage', 'dining', 'east_hall', 'east_corner'])).toBe(true);
    expect(isValidPath(graph, ['dining', 'party'])).toBe(false);
  });

  it('only ever chooses directly connected rooms', () => {
    const graph = new RoomGraph();
    const pathfinder = new EnemyPathfinding(graph);
    const rooms: RoomId[] = ['main_stage', 'dining', 'arcade', 'kitchen', 'west_hall', 'east_hall'];
    let moves = 0;
    for (const current of rooms) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const next = pathfinder.chooseNext({
          current,
          target: current === 'kitchen' ? 'west_corner' : 'east_corner',
          route: ['main_stage', 'dining', 'east_hall', 'east_corner'],
          previous: null,
          rng: deterministic,
        });
        if (next) {
          expect(graph.areConnected(current, next)).toBe(true);
          moves += 1;
        }
      }
    }
    expect(moves).toBeGreaterThan(20);
  });
});

describe('Difficulty profiles', () => {
  it('uses per-character curves rather than one global multiplier', () => {
    const difficulty = new DifficultyManager();
    difficulty.setNight(1);
    const barnaby1 = difficulty.intervalFor('barnaby');
    const vex1 = difficulty.intervalFor('vex');
    expect(barnaby1).not.toBe(vex1);

    difficulty.setNight(5);
    expect(difficulty.intervalFor('barnaby')).toBeLessThan(barnaby1);
    expect(difficulty.intervalFor('vex')).toBeLessThan(vex1);
    expect(difficulty.attackWindowFor('marlow')).toBeGreaterThan(1);
  });

  it('clamps custom levels to 0..20 and disables zero-level characters', () => {
    const difficulty = new DifficultyManager();
    difficulty.setCustomLevels({ barnaby: 99, marlow: -5, pepper: 12, vex: 20 });
    expect(difficulty.getLevel('barnaby')).toBe(20);
    expect(difficulty.getLevel('marlow')).toBe(0);
    expect(difficulty.isActive('marlow')).toBe(false);
    expect(difficulty.isCustom()).toBe(true);
  });
});

describe('Door defence', () => {
  it('animates through valid states and physically blocks attacks', () => {
    const events = new GameEvents();
    const mesh = new THREE.Object3D();
    const door = new DoorController({
      side: 'left',
      mesh,
      closedY: 1.4,
      openY: 4.2,
      travelSeconds: 0.2,
      events,
    });
    expect(door.isClosed()).toBe(false);
    expect(door.close()).toBe(true);
    expect(door.state).toBe('CLOSING');
    expect(door.isDrawingPower()).toBe(true);
    door.update(0.05);
    expect(door.isClosed()).toBe(false);
    expect(mesh.position.y).toBeGreaterThan(1.4);
    door.update(1);
    expect(door.isClosed()).toBe(true);
    expect(door.isBlocking()).toBe(true);
    expect(door.open()).toBe(true);
    door.update(1);
    expect(door.isClosed()).toBe(false);
    expect(door.isBlocking()).toBe(false);
  });

  it('refuses invalid transitions and locks permanently open after power failure', () => {
    const events = new GameEvents();
    const door = new DoorController({
      side: 'right',
      mesh: new THREE.Object3D(),
      closedY: 1.4,
      openY: 4.2,
      travelSeconds: 0.2,
      events,
      });
    expect(door.open()).toBe(false);
    door.close();
    door.update(1);
    door.forceOpen();
    door.update(1);
    expect(door.lockedOpen).toBe(true);
    expect(door.close()).toBe(false);
    expect(door.state).toBe('OPEN');
  });
});

describe('Attack resolution', () => {
  const enemy = { def: { id: 'barnaby', side: 'right' as const } };

  it('blocks a lethal hit behind a closed door and allows it otherwise', () => {
    const events = new GameEvents();
    let doorBlocking = true;
    const office = {
      isDoorBlocking: () => doorBlocking,
    } as unknown as Office;
    const attacks = new AttackManager(office, events, () => true);
    expect(attacks.resolve(enemy)).toBe('blocked');
    doorBlocking = false;
    expect(attacks.resolve(enemy)).toBe('killed');
  });

  it('never resolves attacks outside the accepted phases', () => {
    const office = { isDoorBlocking: () => false } as unknown as Office;
    const attacks = new AttackManager(office, new GameEvents(), () => false);
    expect(attacks.resolve(enemy)).toBe('blocked');
  });
});

describe('Power failure encounter', () => {
  const enemy = {
    def: { id: 'barnaby', side: 'right' as const },
    isActive: true,
    aggression: 12,
  } as unknown as Enemy;

  it('waits, warns, then attacks after a variable delay', () => {
    const controller = new PowerFailureController(new GameEvents(), () => 0.5);
    let warned = 0;
    let attacked = 0;
    controller.begin([enemy], {
      onWarning: () => (warned += 1),
      onAttack: () => (attacked += 1),
      onQuiet: () => undefined,
    });
    expect(controller.getScheduledDelay()).toBeGreaterThan(5);
    for (let i = 0; i < 60 && attacked === 0; i += 1) controller.update(1);
    expect(warned).toBe(1);
    expect(attacked).toBe(1);
    expect(controller.isActive()).toBe(false);
  });

  it('does not force a loss when nobody is active', () => {
    const controller = new PowerFailureController(new GameEvents(), () => 0.5);
    let quiet = 0;
    let attacked = 0;
    controller.begin([], {
      onWarning: () => undefined,
      onAttack: () => (attacked += 1),
      onQuiet: () => (quiet += 1),
    });
    for (let i = 0; i < 40; i += 1) controller.update(1);
    expect(quiet).toBe(1);
    expect(attacked).toBe(0);
  });
});
