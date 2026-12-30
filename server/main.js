"use strict";
// fh-radial: one key, a ring of entries. This side reads data/fh-radial.json, takes entries from other scripts, and decides what each player
// sees and may choose. A command is typed by the player's own game, so its script checks it as always.
const fs = require("fs"), path = require("path");
const { DEFAULTS, parse: parseSettings, entryOf, idsOf } = require("./settings.js"), { visible, model, find } = require("./pages.js"), { pageOf } = require("./lang.js");
const NAME = "fh-radial", FILE = path.resolve(process.cwd(), "data/fh-radial.json");
const core = Imports.get("hmp-core"), Hmp = Imports.get("hmp-lib");
const log = { info: (t) => console.log(`[${NAME}] ${t}`), warn: (t) => console.warn(`[${NAME}] ${t}`), error: (t) => console.error(`[${NAME}] ${t}`) };
const limit = Hmp.rateLimit.create({ limit: 12, windowMs: 3000 });

// ---- settings
let settings = parseSettings({});
function load() {
  let raw = null;
  try { raw = JSON.parse(fs.readFileSync(FILE, "utf8").replace(/^\uFEFF/, "")); } catch (error) {
    if (error.code !== "ENOENT") { log.error(`data/fh-radial.json cannot be read, it is left as it is: ${error.message}`); return false; }
    raw = DEFAULTS;
    try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, `${JSON.stringify(raw, null, 2)}\n`); } catch (e) { log.warn(`data/fh-radial.json could not be written: ${e.message}`); }
  }
  settings = parseSettings(raw, log.warn);
  return true;
}

// ---- the scripts on this server: an entry that needs one is not shown without it
const stopped = new Set();
const running = (name) => !stopped.has(name) && /^[\w.-]+$/.test(name) && fs.existsSync(path.resolve(process.cwd(), "resources", name, "package.json"));

// ---- entries of other scripts
const added = new Map(); // id -> { resource, parent, entry }
const taken = () => new Set([...settings.entries, ...[...added.values()].map((a) => a.entry)].flatMap(idsOf));
const menu = Object.freeze({
  // { resource, id, label, icon, onSelect(player) | command | event | clientEvent | items, parent, needs, group, grade, job, duty, house, canSee(player) }. Returns what takes it away again.
  add(raw) {
    const resource = String((raw && raw.resource) || "").trim();
    if (!resource) throw new Error("[fh-radial] menu.add needs the name of your resource");
    const old = added.get(raw.id);
    if (old && old.resource === resource) added.delete(raw.id); // the same script says it again
    let entry;
    try { entry = entryOf(raw, taken(), (t) => log.warn(`${resource}: ${t}`)); } catch (error) { if (old && old.resource === resource) added.set(raw.id, old); throw new Error(`[fh-radial] ${error.message}`); }
    const mine = { resource, parent: raw.parent ? String(raw.parent) : "", entry };
    added.set(entry.id, mine);
    return () => added.get(entry.id) === mine && added.delete(entry.id);
  },
  remove: (id) => added.delete(String(id)),
});
// The file's entries first, then the others, each in the submenu it asked for; without that submenu, in the first ring.
function all() {
  const copy = (e) => (e.items ? { ...e, items: e.items.map(copy) } : e), entries = settings.entries.map(copy), later = [...added.values()].map((a) => ({ ...a, entry: copy(a.entry) }));
  const inside = (one, id) => Boolean(find([one], id));
  const whole = [...entries, ...later.map((a) => a.entry)];
  for (const { parent, entry } of later) {
    const place = parent && !inside(entry, parent) ? find(whole, parent) : null;
    if (place && place.items) place.items.push(entry); else entries.push(entry);
  }
  return entries;
}

// ---- who may use what
const attempt = async (what, ask) => { try { return Boolean(await ask()); } catch (error) { log.warn(`${what}: ${error.message}`); return false; } };
const any = async (list, ask) => (await Promise.all(list.map(ask))).some(Boolean);
function jobsOf(player) {
  let jobs = null;
  try { jobs = Imports.get("hmp-jobs"); } catch (_) {}
  if (!jobs || !jobs.employment) return async () => false;
  return async (id, least, duty) => { const e = await jobs.employment.get(player, id); return Boolean(e && e.status === "employed" && e.grade >= least && (!duty || jobs.duty.isOnDuty(player, id))); };
}
function allowedFor(player) {
  const works = jobsOf(player), house = String(player.house || "").toLowerCase();
  return async (e) => {
    if (e.needs && e.needs.length && !e.needs.some(running)) return false;
    if (e.house && e.house.length && !e.house.includes(house)) return false;
    if (e.group && e.group.length && !(await attempt(`Group of '${e.id}'`, () => any(e.group, (g) => core.groups.has(player, g, e.grade))))) return false;
    if (e.job && e.job.length && !(await attempt(`Job of '${e.id}'`, () => any(e.job, (j) => works(j, e.grade, e.duty))))) return false;
    return !e.canSee || attempt(`canSee of '${e.id}'`, () => e.canSee(player));
  };
}

// ---- the players
const online = (player) => Boolean(player) && player.connected !== false;
const send = (player, event, data) => { try { if (online(player)) player.emit(`${NAME}:${event}`, JSON.stringify(data)); } catch (error) { log.warn(`${event} not sent: ${error.message}`); } };
const greet = (player) => send(player, "config", { key: settings.key, hold: settings.hold, words: pageOf(settings.language) });
const from = (event, act) => Events.onClient(`${NAME}:${event}`, (player, raw) => {
  if (!player || !limit.allow(player.id)) return;
  Promise.resolve().then(() => act(player, raw)).catch((error) => log.warn(`${event}: ${error.message}`));
});
from("hello", greet);
from("open", async (player) => {
  const { language } = settings;
  send(player, "open", { items: model(await visible(all(), allowedFor(player)), language, pageOf(language).more) });
});
from("choose", async (player, raw) => {
  let id = "";
  try { id = typeof raw === "string" && raw.length < 512 ? String(JSON.parse(raw).id) : ""; } catch (_) {}
  const entry = id && find(await visible(all(), allowedFor(player)), id); // asked again: what they saw may be old, or made up
  if (!entry || !online(player)) return;
  if (entry.onSelect) await entry.onSelect(player);
  else if (entry.event) Events.emit(entry.event, player, entry.data);
});

// The "admin" group, or whoever may change stats in afk-adminmenu.
const isStaff = async (player) => { try { if (await core.groups.has(player, "admin", 0) === true) return true; } catch (_) {} try { return await Imports.get("afk-adminmenu").admin.can(player, "stats") === true; } catch (_) { return false; } };
Events.on("chatCommand", async (player, _message, word, args) => {
  if (!player || String(word || "").toLowerCase().replace(/^\//, "") !== "radial") return;
  if (!(await isStaff(player))) return player.sendChat("[radial] You do not have permission to do that.");
  if (String((args || [])[0] || "").toLowerCase() !== "reload") return player.sendChat("[radial] /radial reload reads data/fh-radial.json again.");
  const fine = load();
  if (fine) for (const one of PlayerManager.getAll()) greet(one);
  player.sendChat(fine ? `[radial] Settings read again: ${settings.entries.length} entries.` : "[radial] data/fh-radial.json has a mistake in it, look at the server's console.");
});
Events.on("resourceStart", (name) => { stopped.delete(name); });
Events.on("resourceStop", (name) => { if (name === NAME) return; stopped.add(name); for (const [id, one] of added) if (one.resource === name) added.delete(id); });

load();
Exports.register("menu", menu);
Events.emit(`${NAME}:ready`); // for scripts that started before this one
for (const player of PlayerManager.getAll()) greet(player);
log.info(`Ready: ${settings.entries.length} entries, key ${settings.key.toUpperCase()}, language ${settings.language}.`);
