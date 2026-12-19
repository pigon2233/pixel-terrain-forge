function createScene(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const art = {};
  const { clamp, floor, gate, moves } = Ashen;
  const { sin, cos, round, PI } = Math;
  const ready = Promise.all("sky citadel pines bridge ledge coals vow hollow blade bane".split(" ").map(name => {
    art[name] = new Image();
    art[name].src = window.ashenArt?.[name] ?? `art/${name}.png`;
    return art[name].decode();
  }));
  let camera = 0, time = 0, shake = 0, sparks = [], labels = [];
  const fallen = new WeakMap();
  function resize() {
    const aspect = canvas.clientWidth / canvas.clientHeight;
    canvas.width = round(clamp(360 * aspect, Math.min(554, 408 * aspect), 720));
    canvas.height = round(canvas.width / aspect);
    ctx.imageSmoothingEnabled = false;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function pixel(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(round(x), round(y), w, h);
  }
  function glow(x, y, r, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = light;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.globalCompositeOperation = "source-over";
  }
  function burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      sparks.push({ x, y, dx: Math.random() * 205 - 100, dy: -Math.random() * 156,
        life: .15 + Math.random() * .42, color: i % 2 ? color : "#ffebad" });
    }
  }
  function effect({ x, y, type, value }) {
    if (["hurt", "strike", "kill", "rage"].includes(type)) {
      shake = type === "rage" ? 5 : 2.5;
      burst(x, y - 26, type === "kill" ? 58 : 22, type === "hurt" ? "#ff2749" : "#ff8139");
      if (value) labels.push({ x, y: y - (type === "kill" ? 92 : 72), text: type === "kill" ? `+${value}` : `−${value}`,
        color: type === "hurt" ? "#ff6262" : type === "kill" ? "#ffd17b" : "#fff6d8", life: .78 });
    }
    if (type === "bell") burst(x, y - 6, 29, "#ffc453");
    if (type === "roll" || type === "jump") burst(x, y, 6, "#8e9daa");
  }
  function flame(x, y, h, seed, blue = false) {
    const palette = blue ? ["#347cfe", "#40d9ff", "#ccffff"] : ["#f04414", "#ff8d0c", "#fff397"];
    for (let j = 0; j < 3; j++) {
      const size = h * (1 - .24 * j) * (.93 + .17 * sin(time * 11 + seed + j));
      for (let i = 0; i < size; i++) {
        const u = i / size;
        const w = Math.max(1, round(size * .35 * (1 - u) * (1 + .25 * sin(i * .8 - time * 17))));
        const bend = sin(seed + u * 6 - time * 7) * u * size * .16 + u * u * size * .15;
        pixel(x + bend - w / 2, y - i, w, 1, palette[j]);
      }
    }
  }
  function bonfire(x) {
    const y = floor - 5;
    glow(x, y - 9, 75 + sin(time * 8) * 3, "#ff5e122b");
    glow(x, y - 10, 44, "#ff670e59");
    ctx.save();
    ctx.translate(x - 8, y - 38);
    ctx.rotate(1.33);
    ctx.drawImage(art.blade, -12, -15);
    ctx.restore();
    ctx.drawImage(art.coals, x - 24, floor - 31);
    for (let i = -2; i <= 2; i++) flame(x + i * 5, y - 1, 31 - 7 * Math.abs(i), i);
    glow(x, y - 13, 22, "#ff901a88");
    for (let i = 0; i < 32; i++) {
      const t = (time * (.45 + .25 * sin(i)) + i * .33) % 1;
      pixel(x + 14 * sin(i * 91 + t * 2) + 19 * t * t, y - t * 66, 1, i % 2 + 1, `rgba(255,${150 + i * 3},68,${1 - t})`);
    }
  }
  function swing(angle, radius, foe) {
    const color = foe ? "#ff673c" : "#a7eeff";
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, radius - i * 1.3, angle - 2.3 + i * .22, angle);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = (9 - i) * .074;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function fighter(a, fade = 0) {
    const foe = a.kind !== "hero", boss = a.kind === "boss";
    const move = moves[a.action];
    const windup = a.age < move.wind;
    const rolling = a.action === "roll";
    const healing = a.action === "heal";
    const rising = a.action === "rise";
    const feet = a.walk && a.action === "idle" ? 1 + Math.floor(a.walk * 7) % 7 : 0;
    const cape = Math.floor(time * 9) % 8;
    const bob = round(sin(a.walk ? a.walk * 13 : time * 3) * 1.1);
    const progress = clamp((a.age - move.wind) / move.active, 0, 1);
    const attacking = progress > 0 && progress < 1;
    ctx.save();
    ctx.translate(round(a.x), round(a.y));
    ctx.scale(a.dir * a.size, a.size);
    if (fade) {
      ctx.globalAlpha = 1 - fade;
      ctx.rotate(-fade * 1.5);
    }
    pixel(-20, -1, 42, 3, "#02041696");
    if (a.flash > 0 && fade < .18) ctx.filter = "brightness(2.7)";
    if (a.invincible > 0 && !rolling && Math.floor(time * 15) % 2) ctx.globalAlpha = .6;
    if (rolling) {
      ctx.translate(0, -21);
      ctx.rotate(a.age / move.total * 2 * PI);
      ctx.scale(.8, .75);
      ctx.translate(0, 28);
    }
    if (boss) {
      glow(0, -40, 65, a.enraged ? "#fb301077" : "#ff5f192e");
      if (a.enraged) for (let i = 0; i < 6; i++) flame(-20 - 2 * i, -20 + i, 38 - i * 4, i);
    }
    if (a.action === "hurt") ctx.rotate(-.16);
    if (attacking) ctx.rotate(.16);
    const sprite = foe ? art.hollow : art.vow;
    ctx.drawImage(sprite, feet * 88, 72, 88, 16, -55, -16, 88, 16);
    ctx.drawImage(sprite, cape * 88, 0, 88, 74, -55, -88 + bob, 88, 74);
    if (foe) {
      glow(7, -43 + bob, windup ? 21 : 10, windup ? "#ff3d18e8" : "#fe451ba6");
      if (windup) pixel(-4, -43 + bob, 25, 1, "#ffd8a4");
    }
    if (healing) {
      glow(0, -22, 38, "#ffb22695");
      flame(12, -32, 11, 0);
    }
    if (!rolling && !healing) {
      let angle = foe ? .27 : .34;
      if (rising) angle = -1.57;
      if (move.wind) {
        if (windup) angle -= 2.56 * Math.min(1, a.age / move.wind * 1.65);
        else if (attacking) angle = -2.2 + progress * 2.97;
        else angle += .5 * (move.total - a.age) / (move.total - move.wind - move.active);
      }
      ctx.translate(7 + (attacking ? 6 : 0), -21 + bob);
      if (attacking) swing(angle, foe ? 57 : 48, foe);
      ctx.rotate(angle);
      ctx.drawImage(foe ? art.bane : art.blade, -12, -15);
      if (windup && foe) {
        glow(49, 0, 18, "#ff441498");
        pixel(15, -5, 34, 1, "#ffb36c");
      }
    }
    ctx.restore();
    if (foe && !boss && a.hp > 0 && a.hp < a.max) {
      pixel(a.x - 21, a.y - 75 * a.size, 42, 4, "#120e14");
      pixel(a.x - 20, a.y - 75 * a.size + 1, round(a.hp / a.max * 40), 2, "#ed4747");
    }
  }
  function motes() {
    for (let i = 1; i < 160; i++) {
      const f = time * (5 + i % 7);
      const x = (i * 191 + f + sin(i * 22 + time) * 4) % 810;
      const y = 292 - (i * 743 + f * .54) % 253;
      const warm = i % 4 !== 0;
      ctx.globalAlpha = .62 + .35 * sin(i * 129 + time * 2);
      if (i % 5 === 0) glow(x, y, 6, warm ? "#ff842b68" : "#66f9ff55");
      pixel(x, y, i % 5 ? 1 : 2, 1, warm ? "#ffb35d" : "#ceffff");
    }
    ctx.globalAlpha = 1;
  }
  function draw(g, dt) {
    time += dt;
    const w = canvas.width, h = canvas.height;
    const target = clamp(g.hero.x - w * .45, 0, 2250 - w);
    camera += (target - camera) * (Math.abs(target - camera) > 340 ? 1 : Math.min(1, dt * 8));
    shake = Math.max(0, shake - dt * 19);
    ctx.save();
    ctx.translate(round(sin(time * 180) * shake), round(Math.min(39, h * .78 - floor) + shake * cos(time * 132)));
    ctx.drawImage(art.sky, -round(camera * .04), -44);
    for (let i = 0; i < 8; i++) {
      const x = 212 + (i * 37 + time * 5) % 119 - camera * .12;
      const y = 109 + sin(i * 173) * 12 + i;
      const wing = round(sin(time * 4 + i) * 1.6);
      for (let j = -3; j <= 3; j++) pixel(x + j, y + Math.abs(j) * wing / 3, 1, 1, "#1c3448");
    }
    ctx.drawImage(art.citadel, -round(camera * .23), -44);
    ctx.drawImage(art.pines, -round(camera * .43), -44);
    ctx.drawImage(art.bridge, -round(camera), -44);
    motes();
    ctx.translate(-round(camera), 0);
    for (const [x, y] of Ashen.ledges) ctx.drawImage(art.ledge, x, y);
    for (const x of Ashen.fires) if (Math.abs(x - camera - w / 2) < w / 2 + 88) bonfire(x);
    for (const item of [g.drop, ...g.treasure]) {
      if (!item || item.taken) continue;
      const y = item.y + sin(time * 3) * 3;
      glow(item.x, y - 5, 25, item.souls ? "#4bdeffa6" : "#ffbe49b0");
      flame(item.x, y, 14, 0, !!item.souls);
    }
    if (g.boss.awake) {
      for (let i = 0; i < 10; i++) flame(gate - i * 2, floor, 68 + i * 14, i, true);
    }
    for (const e of g.enemies) {
      if (!e.hp && !fallen.has(e)) fallen.set(e, time);
      const fade = e.hp ? 0 : (time - fallen.get(e)) / .48;
      if (fade < 1 && e.x > camera - 120 && e.x < camera + w + 120) fighter(e, fade);
    }
    if (g.hero.hp) fighter(g.hero);
    for (const wave of g.projectiles) {
      glow(wave.x, floor - 8, 29, "#ff47048a");
      for (let j = 0; j < 5; j++) flame(wave.x - wave.dir * j * 4, floor, 26 - j * 4, j);
    }
    sparks = sparks.filter(s => {
      s.x += s.dx * dt;
      s.y += s.dy * dt;
      s.dy += dt * 304;
      s.life -= dt;
      pixel(s.x, s.y, 2, 2, s.color);
      return s.life > 0;
    });
    labels = labels.filter(l => {
      l.life -= dt;
      l.y -= 35 * dt;
      ctx.font = "bold 12px Georgia";
      ctx.fillStyle = "#120e1c";
      ctx.fillText(l.text, l.x + 1, l.y + 1);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, l.x, l.y);
      return l.life > 0;
    });
    ctx.restore();
  }
  return { ready, draw, effect };
}
