import assert from "node:assert/strict";
import test from "node:test";
import "../game/combat.js";

const { create, press, update, floor, fires, step } = globalThis.Ashen;
function run(g, seconds, axis = 0) {
  for (let i = 0; i < Math.round(seconds / step); i++) update(g, axis);
}

test("the opening is safe, pause halts movement and a slash only hits once", () => {
  const g = create();
  run(g, 4);
  assert.equal(g.enemies[0].awake, false);
  press(g, "pause");
  run(g, 2, 1);
  assert.equal(g.hero.x, 208);
  press(g, "pause");
  g.hero.x = 405;
  press(g, "slash");
  run(g, .24);
  assert.equal(g.hero.stamina, 88);
  assert.equal(g.enemies[0].hp, g.enemies[0].max - 24);
  run(g, .8);
  assert.equal(g.hero.hp, 76);
  assert.ok(g.hero.stamina > 80);
});

test("a timed dash dodges the telegraphed cut but requires stamina", () => {
  for (const enough of [true, false]) {
    const g = create();
    g.hero.x = 405;
    run(g, .59);
    assert.equal(g.enemies[0].action, "cut");
    if (!enough) g.hero.stamina = 0;
    press(g, "dash");
    run(g, .12, 1);
    assert.equal(g.hero.hp, enough ? 100 : 76);
  }
});

test("buffered swings form a mobile three-hit combo, then start over", () => {
  const g = create();
  for (const name of ["slash", "lift", "finish", "slash"]) {
    press(g, "slash");
    for (let i = 0; i < 18 && g.buffer; i++) update(g, 1);
    assert.equal(g.hero.action, name);
    const start = g.hero.x;
    run(g, Ashen.moves[name].total - .08, 1);
    assert.ok(g.hero.x > start + 10);
  }
  assert.ok(g.hero.stamina >= 48 && g.hero.stamina < 52);
});

test("dash cancels recovery in the air and refreshes on landing", () => {
  const g = create();
  press(g, "jump");
  run(g, .12);
  press(g, "slash");
  run(g, .08);
  press(g, "dash");
  const y = g.hero.y;
  run(g, .14, -1);
  assert.ok(g.hero.x < 135);
  assert.equal(g.hero.y, y);
  run(g, .1);
  assert.equal(g.hero.airDash, false);
  run(g, .6);
  assert.ok(g.hero.airDash && g.hero.ground);
});

test("jump height responds to release, with grace after leaving a platform", () => {
  const g = create();
  const small = create();
  for (const game of [g, small]) press(game, "jump");
  for (let i = 0; i < 38; i++) {
    update(g);
    update(small, 0, i < 6);
  }
  assert.ok(small.hero.y - g.hero.y > 40);
  Object.assign(g.hero, { x: 786, y: 222, vy: 0, ground: true });
  run(g, .05, 1);
  assert.ok(!g.hero.ground);
  press(g, "jump");
  update(g, 1);
  assert.ok(g.hero.vy < 0);
});

test("an aerial strike above an enemy bounces and restores air dash", () => {
  const g = create();
  Object.assign(g.hero, { x: 449, y: 205, ground: false, airDash: false, dashLock: .24 });
  press(g, "slash");
  run(g, .1);
  assert.equal(g.hero.action, "plunge");
  assert.ok(g.hero.airDash && g.hero.vy < 0);
  assert.equal(g.enemies[0].hp, g.enemies[0].max - 32);
  press(g, "dash");
  update(g, 1);
  assert.equal(g.hero.action, "dash");
});

test("a jump pressed shortly before landing does not get lost", () => {
  const g = create();
  press(g, "jump");
  run(g, .61);
  assert.ok(g.hero.vy > 0 && !g.hero.ground);
  press(g, "jump");
  run(g, .11);
  assert.ok(g.hero.vy < 0 && !g.hero.ground);
});

test("responding on the gold cue deflects a boss strike and prevents the quake", () => {
  const g = create();
  g.hero.x = g.boss.x - 70;
  g.boss.turn = 1;
  for (let i = 0; i < 120 && !g.events.some(e => e.type === "cue"); i++) update(g);
  assert.equal(g.boss.action, "quake");
  press(g, "parry");
  run(g, .42);
  assert.equal(g.hero.hp, g.hero.max);
  assert.equal(g.boss.action, "stagger");
  assert.deepEqual(g.projectiles, []);
});

test("a parry can cancel an attack; the gold cue opens a short riposte window", () => {
  const g = create();
  g.hero.x = 405;
  run(g, .44);
  assert.ok(g.events.some(e => e.type === "cue"));
  press(g, "slash");
  run(g, .095);
  press(g, "parry");
  run(g, .16);
  assert.equal(g.hero.hp, 100);
  assert.equal(g.enemies[0].action, "stagger");
  assert.ok(g.hero.counter > 0);
  press(g, "slash");
  run(g, .16);
  assert.equal(g.hero.action, "riposte");
  assert.equal(g.hero.counter, 0);
  assert.equal(g.enemies[0].hp, 10);
});

test("pressing parry too early leaves the knight exposed", () => {
  const g = create();
  g.hero.x = 405;
  run(g, .32);
  press(g, "parry");
  run(g, .4);
  assert.equal(g.hero.hp, 76);
  assert.ok(g.hero.counter <= 0);
});

test("flasks require missing health and uninterrupted drinking", () => {
  const g = create();
  press(g, "heal");
  run(g, 1);
  assert.equal(g.hero.potions, 3);
  g.hero.hp = 25;
  press(g, "heal");
  run(g, .5);
  assert.equal(g.hero.hp, 25);
  run(g, .5);
  assert.equal(g.hero.hp, 83);
  assert.equal(g.hero.potions, 2);
});

test("the two jumps to the extra flask work and the reward persists after resting", () => {
  const g = create();
  g.hero.x = 660;
  press(g, "jump");
  run(g, .61, 1);
  assert.equal(g.hero.y, 222);
  press(g, "jump");
  run(g, .61, 1);
  assert.equal(g.hero.y, 166);
  assert.equal(g.capacity, 4);
  g.hero.y = floor;
  g.hero.x = fires[1];
  press(g, "rest");
  assert.equal(g.hero.potions, 4);
  assert.ok(g.treasure[0].taken);
});

test("death drops carried souls, then respawns at the last fire with one chance to recover them", () => {
  const g = create();
  g.hero.x = fires[1];
  press(g, "rest");
  press(g, "rest");
  g.souls = 65;
  g.hero.hp = 1;
  g.hero.x = 1260;
  run(g, 1);
  assert.equal(g.mode, "dead");
  assert.equal(g.drop.souls, 65);
  assert.equal(g.souls, 0);
  run(g, 3);
  assert.equal(g.mode, "play");
  assert.equal(g.hero.hp, 100);
  assert.ok(Math.abs(g.hero.x - fires[1]) < 43);
  run(g, 1.3, -1);
  assert.equal(g.drop, null);
  assert.equal(g.souls, 65);
});

test("a complete run can defeat every enemy and both boss phases using only gameplay inputs", () => {
  const g = create();
  for (let i = 0; i < 60 / step && g.mode === "play"; i++) {
    const p = g.hero;
    const target = g.enemies.find(e => e.hp && e.x > p.x - 100);
    const dx = target.x - p.x;
    if (p.action === "idle") {
      if (!g.level && p.x > fires[1] - 29) {
        assert.equal(g.souls, 120);
        press(g, "rest");
        for (let j = 0; j < 3; j++) press(g, "upgrade");
        assert.equal(g.level, 2);
        assert.equal(g.souls, 0);
        press(g, "rest");
      } else if (p.hp < 70 && p.potions) press(g, "heal");
      else if (Math.abs(dx) < 62) press(g, "slash");
    }
    update(g, Math.sign(dx));
  }
  assert.ok(g.boss.enraged);
  assert.equal(g.mode, "won");
  assert.equal(g.souls, 300);
});
