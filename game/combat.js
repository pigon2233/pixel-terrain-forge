// Fixed-step simulation shared by the browser and the headless play tests.
const Ashen = (() => {
  const floor = 280, end = 2190, gate = 1630;
  const fires = [118, 1436];
  const ledges = [[670, 222], [818, 166], [986, 216], [1170, 179]];
  const step = 1 / 120;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const chain = ["slash", "lift", "finish"];
  const parryWindow = .22;
  const moves = {
    slash: { wind: .042, active: .106, total: .245, range: 71, damage: 24, cost: 12 },
    lift: { wind: .035, active: .11, total: .245, range: 75, damage: 21, cost: 12 },
    finish: { wind: .085, active: .14, total: .38, range: 96, damage: 40, cost: 16 },
    plunge: { wind: .025, active: .17, total: .255, range: 39, damage: 32, cost: 10 },
    riposte: { wind: .04, active: .15, total: .32, range: 136, damage: 78 },
    cut: { wind: .63, active: .17, total: 1.49, range: 88, damage: 24 },
    thrust: { wind: .47, active: .18, total: 1.08, range: 82, damage: 19 },
    cleave: { wind: .6, active: .21, total: 1.22, range: 114, damage: 33 },
    sweep: { wind: .38, active: .14, total: .68, range: 111, damage: 21 },
    quake: { wind: .85, active: .14, total: 1.55, range: 112, damage: 34 },
    dash: { total: .225, cost: 20 }, parry: { total: .39 }, stagger: { total: .72 },
    heal: { total: .72 }, hurt: { total: .185 },
    rise: { total: .96 }, idle: { total: Infinity },
  };

  function actor(x, hp, kind, size) {
    return { x, y: floor, hp, max: hp, kind, size, dir: kind === "hero" ? 1 : -1,
      walk: 0, action: "idle", age: 0, flash: 0, turn: 0, awake: false };
  }
  function act(a, name) {
    a.action = name;
    a.age = 0;
    a.hit = false;
  }
  function reset(g, x) {
    g.hero = Object.assign(actor(x, 100 + g.level * 15, "hero", 1), {
      vx: 0, vy: 0, ground: true, stamina: 100, regen: 0, invincible: 0, potions: g.capacity,
      coyote: 0, airDash: true, dashLock: 0, combo: 0, chainTime: 0, counter: 0, landing: 0,
    });
    g.enemies = [
      actor(455, 112, "guard", 1.2),
      actor(894, 88, "scout", .95),
      actor(1210, 146, "guard", 1.25),
      actor(1960, 660, "boss", 1.65),
    ];
    g.enemies[1].y = floor - 82;
    g.boss = g.enemies.at(-1);
    g.mode = "play";
    g.projectiles = [];
    g.buffer = null;
    g.freeze = 0;
    g.message = "";
    g.notice = 0;
    g.events = [];
  }
  function create() {
    const g = { time: 0, deaths: 0, souls: 0, level: 0, capacity: 3, checkpoint: 0,
      drop: null, treasure: [{ x: 875, y: 144, flask: true }, { x: 1227, y: 157 }] };
    reset(g, 208);
    return g;
  }
  function event(g, type, a, value) {
    g.events.push({ type, x: a.x, y: a.y, value });
  }
  function say(g, text) {
    g.message = text;
    g.notice = 2;
  }
  function rest(g) {
    const index = fires.findIndex(x => Math.abs(x - g.hero.x) < 43);
    if (index < 0 || g.boss.awake || !g.hero.ground || g.hero.y !== floor) return;
    g.checkpoint = index;
    reset(g, fires[index] + 28);
    g.mode = "rest";
    event(g, "bell", g.hero);
  }
  const cost = g => 40 * (g.level + 1);
  function upgrade(g) {
    if (g.mode !== "rest" || g.souls < cost(g)) return;
    g.souls -= cost(g);
    g.level++;
    g.hero.hp = g.hero.max += 15;
    event(g, "bell", g.hero);
  }
  function press(g, key) {
    if (key === "pause" && ["play", "rest", "pause"].includes(g.mode)) {
      g.mode = g.mode === "play" ? "pause" : "play";
      g.buffer = null;
    } else if (g.mode === "rest") {
      if (key === "rest") g.mode = "play";
      if (key === "upgrade") upgrade(g);
    } else if (g.mode === "play") {
      if (key === "rest") rest(g);
      else if (["slash", "jump", "dash", "heal", "parry"].includes(key)) {
        g.buffer = { key, until: g.time + .15 };
      }
    }
  }
  function tickActor(a, dt) {
    a.age += dt;
    a.flash = Math.max(0, a.flash - dt);
    if (a.age >= moves[a.action].total) act(a, "idle");
  }
  function walk(a, speed, dt) {
    a.x += speed * dt;
    a.walk = speed ? a.walk + dt * Math.abs(speed) / 42 : 0;
  }
  function active(a) {
    const m = moves[a.action];
    return a.age >= m.wind && a.age < m.wind + m.active;
  }
  function reaches(a, b) {
    const dx = (b.x - a.x) * a.dir;
    if (a.action === "plunge") return Math.abs(dx) <= moves.plunge.range && above(a, b);
    return dx >= -10 && dx < moves[a.action].range &&
      b.y > a.y - 50 * a.size && a.y >= b.y - 52 * b.size;
  }
  function above(p, e) {
    const gap = e.y - p.y;
    return gap > 33 * e.size && gap < 55 * e.size + 48;
  }
  function strike(g, e) {
    const p = g.hero;
    p.hit = true;
    const heavy = p.action === "finish" || p.action === "riposte";
    const damage = moves[p.action].damage + g.level * 6;
    e.hp = Math.max(0, e.hp - damage);
    e.flash = .067;
    if (heavy) g.freeze = .033;
    event(g, heavy ? "impact" : "strike", e, damage);
    if (p.action === "plunge") {
      p.vy = -416;
      p.airDash = true;
      p.stamina = Math.min(100, p.stamina + 16);
      event(g, "bounce", p);
    }
    if (e.kind !== "boss") {
      e.recoil = p.dir * (heavy ? 160 : 46);
      if (e.action === "idle" && e.kind !== "scout") act(e, "hurt");
    }
    if (!e.hp) {
      const reward = e.kind === "boss" ? 300 : 40;
      g.souls += reward;
      event(g, "kill", e, reward);
      if (e.kind === "boss") {
        g.mode = "won";
        event(g, "bell", p);
      }
    }
  }
  function hurt(g, damage, dir) {
    const p = g.hero;
    if (p.invincible > 0 || g.mode !== "play") return;
    p.hp = Math.max(0, p.hp - damage);
    p.invincible = .62;
    p.flash = .11;
    p.push = dir;
    p.counter = p.chainTime = 0;
    act(p, "hurt");
    g.freeze = .042;
    event(g, "hurt", p, damage);
    if (!p.hp) {
      g.drop = g.souls ? { x: p.x, y: floor - 16, souls: g.souls } : null;
      g.souls = 0;
      g.deaths++;
      g.mode = "dead";
      g.respawn = 2.4;
    }
  }
  function collect(g) {
    const p = g.hero;
    for (const item of [g.drop, ...g.treasure]) {
      if (!item || item.taken || Math.hypot(p.x - item.x, p.y - 22 - item.y) > 32) continue;
      if (item === g.drop) {
        g.souls += item.souls;
        say(g, `拾回魂火　+${item.souls}`);
        g.drop = null;
      } else if (item.flask) {
        p.potions++;
        g.capacity++;
        say(g, "拾得琥珀瓶　使用次數 +1");
      } else {
        g.souls += 60;
        say(g, "拾得魂火　+60");
      }
      item.taken = true;
      event(g, "bell", p);
    }
  }
  function attack(g) {
    const p = g.hero;
    if (p.counter > 0) return "riposte";
    if (!p.ground && g.enemies.some(e => e.hp && Math.abs(e.x - p.x) < 42 && above(p, e))) {
      return "plunge";
    }
    return chain[p.chainTime > 0 ? p.combo % 3 : 0];
  }
  function canInterrupt(p, key) {
    if (p.action === "idle") return true;
    if (p.action === "dash") return p.age >= .14 && key !== "dash";
    if (!["dash", "parry", "jump"].includes(key)) return false;
    return moves[p.action].wind !== undefined && p.age >= .055;
  }
  function input(g, axis) {
    const p = g.hero;
    if (!g.buffer) return;
    if (g.time > g.buffer.until) {
      g.buffer = null;
      return;
    }
    const { key } = g.buffer;
    if (!canInterrupt(p, key)) return;
    const action = key === "slash" ? attack(g) : key;
    const price = moves[action]?.cost || 0;
    if (price > p.stamina) return;
    if (key === "jump" && !p.ground && p.coyote <= 0) return;
    if (key === "dash" && (p.dashLock > 0 || (!p.ground && !p.airDash))) return;
    if (key === "heal" && !p.ground) return;
    g.buffer = null;
    if (key === "heal" && (!p.potions || p.hp === p.max)) {
      say(g, p.hp === p.max ? "生命已滿" : "琥珀瓶已空，請回篝火休息");
      return;
    }
    if (axis) p.dir = axis;
    if (price) {
      p.stamina -= price;
      p.regen = .34;
    }
    if (key === "jump") {
      p.vy = -492;
      p.ground = false;
      p.coyote = 0;
      p.bouncing = false;
      act(p, "idle");
    } else {
      act(p, action);
      if (key === "dash") {
        p.dashLock = .36;
        p.invincible = Math.max(p.invincible, .18);
        if (!p.ground) p.airDash = false;
        p.vy = 0;
      }
      if (key === "slash") {
        p.combo = chain.indexOf(action) + 1;
        p.chainTime = moves[action].total + .28;
        if (action === "riposte") {
          p.counter = 0;
          p.invincible = .28;
        }
        if (action === "plunge") p.vy = 210;
      }
    }
    event(g, action, p);
  }
  function player(g, axis, jumpHeld, dt) {
    const p = g.hero;
    tickActor(p, dt);
    for (const key of ["invincible", "regen", "chainTime", "dashLock", "counter", "coyote", "landing"]) {
      p[key] = Math.max(0, p[key] - dt);
    }
    if (p.regen <= 0) p.stamina = Math.min(100, p.stamina + dt * 58);
    if (p.action === "idle" && axis) p.dir = axis;
    input(g, axis);

    const move = moves[p.action];
    const dashing = p.action === "dash";
    const attacking = move.wind !== undefined;
    const target = axis * (attacking && p.ground ? 133 : 194);
    const accel = !axis ? 4100 : p.vx * axis < 0 ? 6500 : 3300;
    p.vx += clamp(target - p.vx, -accel * dt, accel * dt);
    let speed = p.vx;
    if (dashing) speed = p.dir * (618 - 360 * (p.age / move.total) ** 2);
    if (p.action === "hurt") speed = p.push * 165 * (1 - p.age / move.total);
    if (p.action === "heal") speed = 0;
    if (p.action === "parry") speed *= .28;
    if (attacking && active(p)) {
      if (p.action === "finish" || p.action === "riposte") speed += p.dir * 115;
      if (!p.hit) {
        const hits = g.enemies.filter(e => e.hp && reaches(p, e));
        for (const e of hits) strike(g, e);
        if (hits.length && p.action === "plunge") p.bouncing = true;
      }
    }
    if (p.action === "heal" && p.age > .55 && !p.hit) {
      p.hit = true;
      p.potions--;
      p.hp = Math.min(p.max, p.hp + 58);
      event(g, "bell", p);
    }
    walk(p, speed, dt);
    p.x = clamp(p.x, g.boss.awake ? gate + 15 : 45, end);
    const last = p.y;
    if (!jumpHeld && !p.bouncing && p.vy < -205) p.vy = -205;
    if (!dashing || p.age > .15) p.vy = Math.min(620, p.vy + 1440 * dt);
    p.y += p.vy * dt;
    const wasGrounded = p.ground;
    p.ground = false;
    for (const [x, y] of [...ledges, [0, floor]]) {
      if (y !== floor && (p.x < x - 2 || p.x > x + 116)) continue;
      if (last <= y && p.y >= y) {
        if (!wasGrounded && p.vy > 160) {
          p.landing = .095;
          event(g, "land", p);
        }
        p.y = y;
        p.vy = 0;
        p.ground = true;
        p.airDash = true;
        p.bouncing = false;
        break;
      }
    }
    if (wasGrounded && !p.ground) p.coyote = .09;
    collect(g);
  }
  function parry(g, e) {
    const p = g.hero;
    if (p.action !== "parry" || p.age > parryWindow) return false;
    p.dir = Math.sign(e.x - p.x) || p.dir;
    p.counter = 1.3;
    p.stamina = Math.min(100, p.stamina + 38);
    p.invincible = .27;
    p.airDash = true;
    act(p, "idle");
    act(e, "stagger");
    e.recoil = p.dir * 105;
    g.freeze = .055;
    event(g, "parried", p);
    return true;
  }
  function enemy(g, e, dt) {
    const p = g.hero, boss = e === g.boss;
    const scout = e.kind === "scout";
    const dx = p.x - e.x, distance = Math.abs(dx);
    if (!e.awake) {
      if (boss ? p.x < gate + 36 : distance > 199) return;
      e.awake = true;
      if (boss) {
        event(g, "bell", e);
        g.notice = 0;
      }
    }
    tickActor(e, dt);
    if (boss && !e.enraged && e.hp <= e.max / 2) {
      e.enraged = true;
      act(e, "rise");
      event(g, "rage", e);
    }
    let speed = 0;
    if (e.action === "idle") {
      e.dir = Math.sign(dx) || e.dir;
      const range = boss ? 94 : scout ? 136 : 65;
      if (distance > range) speed = e.dir * (boss ? 110 : scout ? 128 : 65);
      if (distance <= range) {
        const pattern = boss ? (e.enraged ? ["sweep", "sweep", "cleave", "quake"] : ["cleave", "quake"])
          : scout ? ["thrust"] : ["cut", "thrust"];
        act(e, pattern[e.turn++ % pattern.length]);
        event(g, "warn", e);
      }
    }
    if (scout) {
      // Dive toward the player's platform, then drift back up between passes.
      const dive = e.action === "thrust" && e.age > .31 && e.age < .81;
      const high = floor - 82 + Math.sin(g.time * 4) * 9;
      if (e.age <= .17) e.diveY = p.y - 8;
      const aim = dive ? e.diveY : e.action === "stagger" ? p.y : high;
      e.y += clamp(aim - e.y, -260 * dt, 355 * dt);
      if (e.action === "thrust" && e.age >= .81) speed = -e.dir * 190;
    }
    const until = moves[e.action].wind - e.age;
    if (until > 0 && until <= parryWindow && until + dt > parryWindow) event(g, "cue", e);
    if (active(e)) {
      speed = e.dir * (scout ? 415 : e.action === "thrust" ? 245 : 81);
      if (!e.hit && reaches(e, p)) {
        if (parry(g, e)) return;
        e.hit = true;
        hurt(g, moves[e.action].damage, e.dir);
      }
      if (!e.swung) {
        e.swung = true;
        event(g, "swing", e);
        if (e.action === "quake") {
          for (const dir of [-1, 1]) g.projectiles.push({ x: e.x + 50 * dir, dir });
          event(g, "rage", e);
        }
      }
    } else e.swung = false;
    if (e.recoil) {
      e.x += e.recoil * dt;
      e.recoil *= .92;
      if (Math.abs(e.recoil) < 1) e.recoil = 0;
    }
    walk(e, speed, dt);
    e.x = clamp(e.x, boss ? gate + 32 : 50, boss ? end - 10 : gate - 60);
    if (p.action !== "dash" && Math.abs(p.y - e.y) < 44 && Math.abs(p.x - e.x) < 29) {
      p.x = clamp(e.x + (Math.sign(dx) || e.dir) * 29, g.boss.awake ? gate + 15 : 45, end);
    }
  }
  function update(g, axis = 0, jumpHeld = true) {
    const dt = step;
    if (g.mode === "dead") {
      g.respawn -= dt;
      if (g.respawn <= 0) reset(g, fires[g.checkpoint] + 28);
      return;
    }
    if (g.mode !== "play") return;
    if (g.freeze > 0) {
      g.freeze -= dt;
      return;
    }
    g.time += dt;
    g.notice -= dt;
    player(g, axis, jumpHeld, dt);
    for (const e of g.enemies) if (e.hp && g.mode === "play") enemy(g, e, dt);
    g.projectiles = g.projectiles.filter(w => {
      w.x += w.dir * 200 * dt;
      if (Math.abs(w.x - g.hero.x) < 15 && g.hero.y > floor - 27) {
        hurt(g, 25, w.dir);
        return false;
      }
      return w.x > gate && w.x < end + 24;
    });
  }
  return { create, press, update, cost, step, moves, fires, ledges, floor, gate, clamp, parryWindow };
})();
globalThis.Ashen = Ashen;
