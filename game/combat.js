// Fixed-step simulation shared by the browser and the headless play tests.
const Ashen = (() => {
  const floor = 280, end = 2190, gate = 1630;
  const fires = [118, 1436];
  const ledges = [[670, 222], [818, 166], [986, 216], [1170, 179]];
  const step = 1 / 120;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const spend = { slash: 20, roll: 26, jump: 10 };
  const moves = {
    slash: { wind: .09, active: .14, total: .39, range: 66 },
    cut: { wind: .63, active: .17, total: 1.49, range: 88, damage: 24 },
    thrust: { wind: .48, active: .18, total: 1.18, range: 78, damage: 19 },
    cleave: { wind: .69, active: .22, total: 1.54, range: 109, damage: 33 },
    sweep: { wind: .4, active: .19, total: .95, range: 106, damage: 21 },
    quake: { wind: .95, active: .14, total: 1.92, range: 112, damage: 34 },
    roll: { total: .46 }, heal: { total: .83 }, hurt: { total: .26 },
    rise: { total: 1.35 }, idle: { total: Infinity },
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
      vy: 0, ground: true, stamina: 100, regen: 0, invincible: 0, potions: g.capacity,
    });
    g.enemies = [
      actor(455, 80, "guard", 1.2),
      actor(894, 62, "scout", .95),
      actor(1210, 100, "guard", 1.25),
      actor(1960, 420, "boss", 1.65),
    ];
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
      else if (["slash", "jump", "roll", "heal"].includes(key)) {
        g.buffer = { key, until: g.time + .18 };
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
    return dx >= -10 && dx < moves[a.action].range &&
      b.y > a.y - 50 * a.size && a.y >= b.y - 52 * b.size;
  }
  function strike(g, e) {
    const p = g.hero;
    p.hit = true;
    const damage = 24 + g.level * 6;
    e.hp = Math.max(0, e.hp - damage);
    e.flash = .12;
    g.freeze = .055;
    event(g, "strike", e, damage);
    if (e.kind !== "boss") {
      e.x = clamp(e.x + p.dir * 8, 50, gate - 60);
      if (e.action === "idle") act(e, "hurt");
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
    p.invincible = .8;
    p.flash = .17;
    p.push = dir;
    act(p, "hurt");
    g.freeze = .07;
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
  function player(g, axis, dt) {
    const p = g.hero;
    tickActor(p, dt);
    p.invincible -= dt;
    p.regen -= dt;
    if (p.regen <= 0 && p.action === "idle") p.stamina = Math.min(100, p.stamina + dt * 42);
    if (p.action === "idle" && axis) p.dir = axis;
    if (g.buffer && g.time > g.buffer.until) g.buffer = null;
    if (g.buffer && p.action === "idle") {
      const key = g.buffer.key;
      const price = spend[key] || 0;
      if (price <= p.stamina && (p.ground || key === "slash")) {
        g.buffer = null;
        if (key === "heal" && (!p.potions || p.hp === p.max)) {
          say(g, p.hp === p.max ? "生命已滿" : "琥珀瓶已空，請回篝火休息");
        } else {
          p.stamina -= price;
          p.regen = .55;
          if (key === "jump") {
            p.vy = -358;
            p.ground = false;
          } else {
            act(p, key);
            if (key === "roll") p.invincible = .34;
          }
          event(g, key, p);
        }
      }
    }
    let speed = p.action === "idle" ? axis * 152 : 0;
    if (p.action === "roll") speed = p.dir * 244;
    if (p.action === "hurt") speed = p.push * 86;
    if (p.action === "slash") {
      speed = p.ground ? (p.age < .16 ? p.dir * 58 : 0) : axis * 104;
      if (active(p) && !p.hit) {
        for (const e of g.enemies) if (e.hp && reaches(p, e)) strike(g, e);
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
    p.vy += 830 * dt;
    p.y += p.vy * dt;
    p.ground = false;
    for (const [x, y] of [...ledges, [0, floor]]) {
      if (y !== floor && (p.x < x - 2 || p.x > x + 116)) continue;
      if (last <= y && p.y >= y) {
        p.y = y;
        p.vy = 0;
        p.ground = true;
      }
    }
    collect(g);
  }
  function enemy(g, e, dt) {
    const p = g.hero, boss = e === g.boss;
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
      const range = boss ? 94 : e.kind === "scout" ? 70 : 65;
      if (distance > range) speed = e.dir * (boss ? 85 : e.kind === "scout" ? 92 : 53);
      if (distance <= range) {
        const pattern = e.enraged ? ["sweep", "cleave", "quake"] : ["cleave", "quake"];
        act(e, boss ? pattern[e.turn++ % pattern.length] : e.kind === "scout" ? "thrust" : "cut");
        event(g, "warn", e);
      }
    }
    if (active(e)) {
      speed = e.dir * (e.action === "thrust" ? 245 : 81);
      if (!e.hit && reaches(e, p)) {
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
    walk(e, speed, dt);
    e.x = clamp(e.x, boss ? gate + 32 : 50, boss ? end - 10 : gate - 60);
    if (p.action !== "roll" && p.y > floor - 44 && Math.abs(p.x - e.x) < 29) {
      p.x = clamp(e.x + (Math.sign(dx) || e.dir) * 29, g.boss.awake ? gate + 15 : 45, end);
    }
  }
  function update(g, axis = 0) {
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
    player(g, axis, dt);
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
  return { create, press, update, cost, step, moves, fires, ledges, floor, gate, clamp };
})();
globalThis.Ashen = Ashen;
