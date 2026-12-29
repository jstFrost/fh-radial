"use strict";
// data/fh-radial.json, made safe: what is wrong is left out and told, the rest works.
const { LANGUAGES, entryName } = require("./lang.js");
const DEFAULTS = {
  language: "en", key: "b", hold: true,
  entries: [
    { id: "inventory", label: "{inventory}", icon: "locked-chest", command: "/inventory", needs: ["fh-inventory", "hmp-inventory"] },
    { id: "emotes", label: "{emotes}", icon: "drama-masks", command: "/emotemenu", needs: ["fh-emotewheel", "hmp-emotes"] },
    { id: "points", label: "{points}", icon: "laurels", command: "/points", needs: "hmp-houses" },
    { id: "report", label: "{report}", icon: "quill-ink", command: "/report", needs: "fh-adminmenu" },
    { id: "staff", label: "{staff}", icon: "skeleton-key", command: "/admin", needs: "hmp-admin", group: "admin" },
  ],
};
const MAX_DEPTH = 5, HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
const text = (value, most) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, most) : "");
const list = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]).map((v) => text(v, 64)).filter(Boolean);
const grade = (value) => (Number.isInteger(value) && value > 0 ? value : 0);

// A label is a text, a text for each language, or "{word}" for one of ours.
function labelOf(label, language) {
  if (label && typeof label === "object") return text(label[language] || label.en || Object.values(label).find((v) => typeof v === "string"), 40);
  const own = /^\{(\w+)\}$/.exec(text(label, 40));
  return own ? entryName(language, own[1]) : text(label, 40);
}
const ACTIONS = ["items", "command", "event", "clientEvent", "onSelect"];
// One entry, or an Error that says what is wrong with it. seen: the ids already taken.
function entryOf(raw, seen, warn, depth = 1) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("an entry must be { id, label, icon, ... }");
  const id = text(raw.id, 64), where = `'${id || labelOf(raw.label, "en") || "?"}'`;
  if (!/^[\w.:-]+$/.test(id)) throw new Error(`${where} needs an id of letters, digits, - and _`);
  if (seen.has(id)) throw new Error(`${where} is there twice`);
  if (!labelOf(raw.label, "en")) throw new Error(`${where} needs a label`);
  const does = ACTIONS.filter((key) => raw[key] !== undefined && raw[key] !== null);
  if (does.length !== 1) throw new Error(`${where} needs exactly one of ${ACTIONS.join(", ")}`);
  const entry = { id, label: raw.label, icon: text(raw.icon, 64), description: raw.description, needs: list(raw.needs), group: list(raw.group), grade: grade(raw.grade), job: list(raw.job), duty: raw.duty === true, house: list(raw.house).map((h) => h.toLowerCase()) };
  const wrong = entry.house.find((h) => !HOUSES.includes(h));
  if (wrong) throw new Error(`${where} has an unknown house '${wrong}'`);
  if (raw.canSee !== undefined) { if (typeof raw.canSee !== "function") throw new Error(`${where}: canSee must be a function`); entry.canSee = raw.canSee; }
  const what = does[0];
  if (what === "items") {
    if (!Array.isArray(raw.items)) throw new Error(`${where}: items must be a list`);
    if (depth >= MAX_DEPTH) throw new Error(`${where} is a submenu too deep`);
    seen.add(id);
    entry.items = entriesOf(raw.items, seen, warn, depth + 1);
  } else if (what === "onSelect") {
    if (typeof raw.onSelect !== "function") throw new Error(`${where}: onSelect must be a function`);
    entry.onSelect = raw.onSelect;
  } else {
    entry[what] = text(raw[what], 200);
    if (what === "command") entry.command = `/${entry.command.replace(/^\/+\s*/, "")}`;
    if (!entry[what] || entry[what] === "/") throw new Error(`${where}: ${what} is empty`);
    if (what !== "command" && raw.data !== undefined) entry.data = raw.data;
  }
  seen.add(id);
  return entry;
}
function entriesOf(raw, seen, warn, depth = 1) {
  const good = [];
  for (const one of raw) { try { good.push(entryOf(one, seen, warn, depth)); } catch (error) { warn(`Left out: ${error.message}.`); } }
  return good;
}
function parse(raw, warn = () => {}) {
  const from = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const language = text(from.language, 8).toLowerCase() || DEFAULTS.language, key = text(from.key, 16).toLowerCase();
  if (!LANGUAGES.includes(language)) warn(`There is no language '${language}': it is one of ${LANGUAGES.join(", ")}.`);
  return { language: LANGUAGES.includes(language) ? language : "en", key: key || DEFAULTS.key, hold: from.hold !== false, entries: entriesOf(Array.isArray(from.entries) ? from.entries : DEFAULTS.entries, new Set(), warn) };
}
module.exports = { DEFAULTS, parse, entryOf, labelOf, idsOf: (entry) => [entry.id, ...(entry.items || []).flatMap((e) => module.exports.idsOf(e))] };
