"use strict";
// What one player sees of the menu. Entries they may not use are not sent at all, nor submenus with nothing left in them.
const { labelOf } = require("./settings.js");
const MOST = 8; // places round the ring
// allowed(entry): whether this player may use it, now.
async function visible(entries, allowed) {
  const kept = await Promise.all(entries.map(async (entry) => {
    if (!(await allowed(entry))) return null;
    if (!entry.items) return entry;
    const items = await visible(entry.items, allowed);
    return items.length ? { ...entry, items } : null;
  }));
  return kept.filter(Boolean);
}
// More than the ring holds: the last place opens the rest.
function paged(items, more, id = "more") {
  if (items.length <= MOST) return items;
  return [...items.slice(0, MOST - 1), { id: `${id}+`, label: more, icon: "star-swirl", items: paged(items.slice(MOST - 1), more, `${id}+`) }];
}
// For the page: words in the player's language, and only what it needs.
function model(entries, language, more, id = "more") {
  return paged(entries.map((e) => ({
    id: e.id, label: labelOf(e.label, language), icon: e.icon, ...(labelOf(e.description, language) ? { description: labelOf(e.description, language) } : {}),
    ...(e.items ? { items: model(e.items, language, more, e.id) } : e.command ? { command: e.command } : e.clientEvent ? { clientEvent: e.clientEvent, data: e.data } : {}),
  })), more, id);
}
const find = (entries, id) => { for (const e of entries) { if (e.id === id) return e; const under = e.items && find(e.items, id); if (under) return under; } return null; };
module.exports = { MOST, visible, model, find };
