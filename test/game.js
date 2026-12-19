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
  run(g, .4);
  assert.equal(g.hero.stamina, 80);
  assert.equal(g.enemies[0].hp, 56);
  run(g, .8);
  assert.equal(g.hero.hp, 76);
  assert.ok(g.hero.stamina > 80);
});

test("a timed roll dodges the telegraphed cut but requires stamina", () => {
  for (const enough of [true, false]) {
    const g = create();
    g.hero.x = 405;
    run(g, .59);
    assert.equal(g.enemies[0].action, "cut");
    if (!enough) g.hero.stamina = 0;
    press(g, "roll");
    run(g, .12, 1);
    assert.equal(g.hero.hp, enough ? 100 : 76);
  }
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
  run(g, .7, 1);
  assert.equal(g.hero.y, 222);
  press(g, "jump");
  run(g, .7, 1);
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
