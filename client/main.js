// fh-radial (client): the key, and the page of the ring. What is in the ring is the server's to say.
(function () {
  "use strict";
  const NAME = "fh-radial", BIND = "open", ANSWER_MS = 3000, AGAIN_MS = 500, SETTLE_MS = 150;
  let view = -1, ready = false, open = false, asked = 0, shownAt = 0, pickedAt = 0, config = null, entries = new Map(), bound = false, taken = "";
  const attempt = (task, otherwise = null) => { try { return task(); } catch (error) { console.warn(`[${NAME}] ${error && error.message}`); return otherwise; } };
  const parse = (raw) => { try { return (typeof raw === "string" ? JSON.parse(raw || "{}") : raw) || {}; } catch (_) { return {}; } };
  const server = (name, data) => Events.emitServer(`${NAME}:${name}`, JSON.stringify(data || {}));
  const dead = () => attempt(() => LocalPlayer.stateInfo.isDead() === true, false);

  // ---- the key: a row of the game's Controls page, where the player can change it
  const rows = typeof Keybinds === "object" && Boolean(Keybinds);
  const currentKey = () => (rows && attempt(() => Keybinds.getKey(BIND))) || config.key;
  function takeKey() { // the game must not act on it as well
    const key = currentKey();
    if (key === taken) return;
    if (taken) attempt(() => Game.setKeySwallowed(taken, false));
    taken = key;
    attempt(() => Game.setKeySwallowed(key, true));
  }
  function bindKey() {
    if (rows) attempt(() => Keybinds.define(BIND, { label: config.words.control, category: config.words.category, key: config.key }));
    if (!bound) {
      bound = true;
      if (rows) {
        Events.on("keybindPressed", (id) => { if (id === BIND) ask(); });
        Events.on("keybindReleased", (id) => { if (id === BIND) release(); });
      } else { Key.bind(config.key, "down", ask); Key.bind(config.key, "up", release); }
      setInterval(takeKey, 2000);
    }
    takeKey();
  }

  // ---- the page
  function make() {
    if (view >= 0) return;
    view = attempt(() => Web.createView(`fw://resources/${NAME}/ui/index.html`, { visible: false, zIndex: 190 }), -1);
    if (typeof view !== "number" || view < 0) { view = -1; return console.error(`[${NAME}] the page could not be created`); }
    Web.on(view, "ready", () => { ready = true; });
    Web.on(view, "close", hide);
    Web.on(view, "pick", (raw) => {
      const entry = open && entries.get(String(parse(raw).id));
      if (!entry) return;
      pickedAt = Date.now();
      hide(); // first, so that what it opens gets the mouse
      if (entry.command) attempt(() => Chat.send(entry.command));
      else if (entry.clientEvent) attempt(() => Events.emit(entry.clientEvent, JSON.stringify(entry.data === undefined ? {} : entry.data)));
      else server("choose", { id: entry.id });
    });
  }
  // The key asks the server, since what a player may use changes; the ring opens with the answer.
  function ask() {
    const now = Date.now();
    if (open || !ready || dead() || now - asked < ANSWER_MS || now - pickedAt < AGAIN_MS) return; // just picked: the key is still down
    asked = now;
    server("open");
  }
  // Let go. Once the ring is there its page has the keyboard and says so itself; what the game says while it hands the keyboard over is not a hand.
  function release() {
    if (!config.hold) return;
    if (!open) asked = 0; // before the answer came: it opens nothing
    else if (Date.now() - shownAt > SETTLE_MS) hide();
  }
  function show({ items }) {
    const waited = Date.now() - asked < ANSWER_MS;
    asked = 0;
    if (open || !waited || !Array.isArray(items) || dead() || attempt(() => Chat.isOpen(), false) === true) return;
    entries = new Map();
    const note = (list) => { for (const one of list) { if (one.items) note(one.items); else entries.set(one.id, one); } };
    note(items);
    open = true; shownAt = Date.now();
    Web.emit(view, "open", { items, words: config.words, key: currentKey(), hold: config.hold !== false });
    Web.showView(view);
    Web.focusView(view);
    attempt(() => { const s = Web.getScreenSize(); Game.setCursorPosition(s.width / 2, s.height / 2); });
  }
  function hide() {
    if (!open) return;
    open = false;
    Web.emit(view, "hide", {});
    attempt(() => Web.focusView(view, false));
    attempt(() => Web.hideView(view));
  }

  Events.on(`${NAME}:config`, (raw) => {
    const next = parse(raw);
    if (!next.key || !next.words) return;
    config = next;
    make();
    bindKey();
  });
  Events.on(`${NAME}:open`, (raw) => { if (config && view >= 0) show(parse(raw)); });
  setInterval(() => { if (open && dead()) hide(); }, 500);
  Events.on("resourceStop", (name) => { if (name === NAME) { hide(); if (taken) attempt(() => Game.setKeySwallowed(taken, false)); } });
  // Resources start a moment before the server knows the player, and what is sent then is lost: ask until answered.
  server("hello");
  const asking = setInterval(() => { if (config) clearInterval(asking); else server("hello"); }, 2000);
})();
