(() => {
  const $ = id => document.getElementById(id);
  const scene = createScene($("world"));
  let game = Ashen.create();
  let audio, muted = false;
  function unlock() {
    if (!window.AudioContext || muted) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
  function tone(frequency, end, duration, volume, type = "sine") {
    if (muted || !audio) return;
    const osc = audio.createOscillator(), amp = audio.createGain(), t = audio.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + .012);
    amp.gain.exponentialRampToValueAtTime(.0001, t + duration);
    osc.connect(amp).connect(audio.destination);
    osc.start();
    osc.stop(t + duration);
  }
  function sound(type) {
    if (type === "bell" || type === "kill") {
      for (const f of [220, 440, 656, 921]) tone(f, f * .99, type === "bell" ? 2 : .8, .09);
    } else if (type === "strike") {
      tone(1780, 680, .23, .13, "triangle");
      tone(159, 36, .19, .4);
    } else if (type === "rage" || type === "hurt") {
      tone(123, 28, .68, .22, "triangle");
      tone(91, 24, .7, .34);
    } else if (type === "warn") tone(211, 458, .48, .072, "triangle");
    else if (type === "heal") tone(392, 784, .7, .11);
    else if (type === "slash" || type === "swing") tone(540, 40, .23, .08, "sawtooth");
    else tone(150, 55, .29, .12, "triangle");
  }
  function toggleSound() {
    muted = !muted;
    $("sound").classList.toggle("muted", muted);
    $("sound").setAttribute("aria-label", muted ? "開啟音效" : "關閉音效");
    if (muted) audio?.suspend();
    else { unlock(); sound("bell"); }
  }

  const keys = {
    KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
    KeyW: "jump", Space: "jump", ArrowUp: "jump", KeyJ: "slash", KeyK: "roll",
    KeyL: "heal", KeyE: "rest", KeyM: "sound", Escape: "pause", KeyU: "upgrade", Enter: "resume",
  };
  const held = new Map();
  function command(action) {
    unlock();
    if (action === "sound") return toggleSound();
    if (action === "resume") {
      if (game.mode === "won") game = Ashen.create();
      else if (["pause", "rest"].includes(game.mode)) Ashen.press(game, "pause");
    } else Ashen.press(game, action);
    if (game.mode !== "play") held.clear();
  }
  window.addEventListener("keydown", e => {
    const key = keys[e.code];
    if (!key || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLButtonElement && ["Enter", "Space"].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    held.set(e.code, key);
    command(key);
  });
  window.addEventListener("keyup", e => held.delete(e.code));
  window.addEventListener("blur", () => {
    held.clear();
    if (game.mode === "play") Ashen.press(game, "pause");
  });
  for (const id of ["sound", "pause", "upgrade", "resume"]) {
    $(id).onclick = e => {
      e.currentTarget.blur();
      command(id);
    };
  }
  for (const button of document.querySelectorAll("[data-key]")) {
    button.onpointerdown = e => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      const key = button.dataset.key;
      button.classList.add("held");
      held.set(e.pointerId, key);
      command(key);
    };
    button.onlostpointercapture = e => {
      button.classList.remove("held");
      held.delete(e.pointerId);
    };
  }
  function text(id, value) {
    if ($(id).textContent !== String(value)) $(id).textContent = value;
  }
  function hud() {
    const { hero, boss, mode, souls, deaths, level } = game;
    const battle = boss.awake && boss.hp > 0;
    document.querySelector("main").classList.toggle("battle", battle);
    $("hp").style.width = `${100 * hero.hp / hero.max}%`;
    $("stamina").style.width = `${hero.stamina}%`;
    $("boss").hidden = !battle;
    $("life").style.width = `${100 * boss.hp / boss.max}%`;
    text("souls", souls);
    text("potions", hero.potions);
    const region = hero.x < 651 ? ["殘月古橋", "MOONFALL BRIDGE"] :
      hero.x < Ashen.gate ? ["失落迴廊", "LOST GALLERY"] : ["終鐘聖壇", "THE LAST BELFRY"];
    text("area", region[0]);
    text("english", region[1]);
    const near = !battle && Ashen.fires.some(x => Math.abs(hero.x - x) < 43) && hero.ground;
    text("notice", game.notice > 0 ? game.message : near ? "互動 · 於篝火休息" : "");
    $("overlay").hidden = mode === "play";
    if (mode === "play") return;
    const panels = {
      pause: ["ASHEN VOW", "灰燼誓約", "穿過古橋，擊敗守鐘者。敵人眼中亮起紅光時，留意出刀時機。\n翻滾可短暫避開傷害，停手即可恢復耐力。\n篝火可補給及強化。死亡後，回到原地拾回魂火。", "繼續遊戲"],
      rest: ["REST AT THE FLAME", "篝火休憩", `已記錄重生點，生命與琥珀瓶已補滿，敵人也已復甦。\n誓約等級 ${level + 1}　·　生命 ${hero.max}　·　攻擊 ${24 + 6 * level}\n強化：生命 +15　攻擊 +6`, "離開篝火"],
      dead: ["FALLEN", "誓約未竟", game.drop ? `遺落了 ${game.drop.souls} 點魂火` : "即將於篝火重生"],
      won: ["VOW FULFILLED", "誓約已成", `守鐘者倒下，古橋的鐘聲再次響起。\n殞落 ${deaths} 次　·　魂火 ${souls}　·　誓約等級 ${level + 1}`, "再度踏上古橋"],
    };
    const [sub, heading, description, action] = panels[mode];
    $("overlay").className = mode;
    text("subtitle", sub);
    text("heading", heading);
    text("description", description);
    $("upgrade").hidden = mode !== "rest";
    $("upgrade").disabled = souls < Ashen.cost(game);
    text("upgrade", `強化誓約 · ${Ashen.cost(game)} 魂火`);
    $("resume").hidden = !action;
    text("resume", action || "");
  }
  let previous = 0, elapsed = 0;
  function frame(now) {
    // Catch up through short rendering stalls, but never replay an entire background tab.
    const dt = previous ? Math.min(.2, (now - previous) / 1000) : 0;
    previous = now;
    elapsed += dt;
    const down = new Set(held.values());
    const axis = Number(down.has("right")) - Number(down.has("left"));
    while (elapsed >= Ashen.step) {
      if (down.has("slash") && !game.buffer && game.hero.action === "idle") Ashen.press(game, "slash");
      Ashen.update(game, axis);
      elapsed -= Ashen.step;
    }
    for (const e of game.events) {
      scene.effect(e);
      sound(e.type);
    }
    game.events.length = 0;
    scene.draw(game, game.mode === "pause" ? 0 : dt);
    hud();
    requestAnimationFrame(frame);
  }
  scene.ready.then(() => requestAnimationFrame(frame));
})();
