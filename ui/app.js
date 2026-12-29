"use strict";
// The ring. It turns the mouse into a choice; what the choice does is not decided here.
const $ = (id) => document.getElementById(id), NS = "http://www.w3.org/2000/svg";
const R = 160, M = 50, HUB = 63, FAR = 240; // where the medallions sit, their size, the centre's edge, and past which nothing is pointed at
const send = (name, data) => { try { callEvent(name, JSON.stringify(data || {})); } catch (_) {} };
const at = (r, a) => [Math.sin(a) * r, -Math.cos(a) * r], f = (n) => n.toFixed(2);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const star = (x, y, long, short, points = 4, turn = 0) => "M" + Array.from({ length: points * 2 }, (_, i) => { const [u, v] = at(i % 2 ? short : long, turn + (i * Math.PI) / points); return `${f(x + u)} ${f(y + v)}`; }).join("L") + "Z";
const MOON = "M3.5 -8.5A9.2 9.2 0 1 0 3.5 8.5A10 10 0 0 1 3.5 -8.5Z";
$("rose").innerHTML = `<path d="${star(0, 0, 51, 9.5, 8, Math.PI / 8)}" class="hair" style="opacity:.22"/><path d="${star(0, 0, 53, 12)}" fill="#dfc17b" opacity=".09"/>`;

let W = {}, trail = [], nodes = [], on = null, isOpen = false, key = "", hold = true, letGo = false, angle = 0;
const page = () => trail[trail.length - 1]; // { label, items }
const say = (word, n) => { const line = W[word] || ""; return (Array.isArray(line) ? line[n === 1 ? 0 : 1] : line).replace("{n}", n); };

// A text in the room it has: two lines if it has two words, then smaller.
function fit(node, text, size, room, y, two) {
  node.style.fontSize = ""; node.textContent = text;
  const words = text.split(" ");
  if (two && words.length > 1 && node.getComputedTextLength() > room) {
    let best = 1, least = Infinity;
    for (let i = 1; i < words.length; i++) { const longest = Math.max(words.slice(0, i).join(" ").length, words.slice(i).join(" ").length); if (longest < least) { least = longest; best = i; } }
    node.innerHTML = [words.slice(0, best), words.slice(best)].map((line, i) => `<tspan x="0" y="${y + (i ? 0.62 : -0.5) * size}">${esc(line.join(" "))}</tspan>`).join("");
    const wide = Math.max(...[...node.children].map((line) => line.getComputedTextLength()));
    node.style.fontSize = `${Math.min(size * 0.93, (size * room) / wide)}px`;
    return;
  }
  node.setAttribute("y", y);
  const wide = node.getComputedTextLength();
  if (wide > room) node.style.fontSize = `${(size * room) / wide}px`;
}
function draw() {
  const { items } = page(), n = items.length, step = (2 * Math.PI) / Math.max(n, 1);
  let ring = `<circle r="${R + 7}" class="hair"/><circle r="${R - 7}" class="hair"/><circle r="${R}" class="ticks" stroke-dasharray="1 ${f((2 * Math.PI * R) / 180 - 1)}"/>`;
  items.forEach((_, i) => {
    const [x, y] = at(R, (i + 0.5) * step), moon = i % 2 === 0 && !(n % 2 && i === n - 1 && n > 1);
    ring += `<circle cx="${f(x)}" cy="${f(y)}" r="10" class="well"/>` + (moon ? `<path transform="translate(${f(x)} ${f(y)}) rotate(-30) scale(.75)" d="${MOON}" class="brass"/>` : `<path d="${star(x, y, 7.5, 1.9)}" class="brass"/>`);
  });
  $("ring").innerHTML = ring;
  $("ring").style.animation = "none"; void $("ring").getBoundingClientRect(); $("ring").style.animation = "";
  nodes = items.map((item, i) => {
    const g = document.createElementNS(NS, "g"), [x, y] = at(R, i * step);
    g.setAttribute("class", "item"); g.setAttribute("role", "menuitem"); g.setAttribute("aria-label", item.label);
    g.setAttribute("transform", `translate(${f(x)} ${f(y)})`);
    g.innerHTML = `<g style="animation-delay:${i * 18}ms"><circle class="halo" r="72"/><circle class="disc" r="${M}"/><circle class="hair" r="${M - 5}"/>`
      + `<svg class="icon" x="-18" y="-35" width="36" height="36" viewBox="0 0 512 512">${Object.hasOwn(ICONS, item.icon) ? ICONS[item.icon] : ICONS["polar-star"]}</svg><text></text>`
      + (item.items ? `<path class="dots" d="${star(-8, 34, 2.6, .9)}${star(0, 34, 3.4, 1.1)}${star(8, 34, 2.6, .9)}"/>` : "") + "</g>";
    return g;
  });
  $("items").replaceChildren(...nodes);
  nodes.forEach((g, i) => fit(g.querySelector("text"), items[i].label, 12.5, 80, 19, true));
  on = null; point(mouse ? under(mouse) : -1);
}
// i: a medallion, -1 the centre, -2 nothing.
function point(i) {
  if (i === on) return;
  on = i;
  nodes.forEach((g, k) => g.classList.toggle("on", k === i));
  const deep = trail.length > 1, item = page().items[i];
  $("hub").classList.toggle("on", i === -1 && moved);
  $("hand").classList.toggle("on", Boolean(item));
  if (item) { // the short way round
    const to = (i * 360) / nodes.length;
    angle += ((((to - angle) % 360) + 540) % 360) - 180;
    $("hand").style.transform = `rotate(${angle}deg)`;
  }
  $("arrow").style.display = !item && deep ? "" : "none";
  $("arrow").setAttribute("transform", "translate(0 -26)");
  fit($("title"), item ? item.label : deep ? page().label : W.menu, 17, 98, item && !item.description && !item.items ? 6 : deep && !item ? 3 : 1, true);
  fit($("about"), item ? item.description || (item.items ? say("choices", item.items.length) : "") : say(deep ? "back" : "close"), 13.5, 92, deep && !item ? 20 : 19);
}
let moved = false, mouse = null; // the last move, since this ring was opened
function under(e) {
  const box = $("menu").getBoundingClientRect(), k = 500 / box.width, x = (e.clientX - box.left - box.width / 2) * k, y = (e.clientY - box.top - box.height / 2) * k, far = Math.hypot(x, y), n = nodes.length;
  if (far <= HUB) return -1;
  if (far > FAR || !n) return -2;
  return Math.round((Math.atan2(x, -y) + 2 * Math.PI) / ((2 * Math.PI) / n)) % n;
}
function close() { if (!isOpen) return; isOpen = false; document.body.hidden = true; send("close"); }
function back() { if (trail.length > 1) { trail.pop(); draw(); } else close(); }
function choose(i) {
  const item = page().items[i];
  if (!item) return;
  if (item.items) { trail.push(item); return draw(); }
  isOpen = false; document.body.hidden = true;
  send("pick", { id: item.id });
}
// By what the key writes; where the keyboard has no Latin letters (Greek, Russian...), by where the key is.
const isKey = (e) => { const k = e.key.toLowerCase(), c = e.code.toLowerCase(); return Boolean(key) && (k === key || c === key || (c === `key${key}` && !/^[a-z]$/.test(k))); };
const digit = (e) => { const m = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); return m ? Number(m[1]) - 1 : -1; };

const data = (e) => (typeof e.detail === "string" ? JSON.parse(e.detail) : e.detail) || {};
addEventListener("open", (e) => {
  const d = data(e);
  W = d.words || {}; key = String(d.key || "").toLowerCase(); hold = d.hold !== false;
  document.documentElement.lang = W.locale || "en";
  trail = [{ label: W.menu, items: d.items || [] }];
  isOpen = true; letGo = false; moved = false; mouse = null;
  document.body.hidden = false;
  draw();
});
addEventListener("hide", () => { isOpen = false; document.body.hidden = true; });
addEventListener("mousemove", (e) => { if (!isOpen) return; mouse = e; const i = under(e); if (i !== -1) moved = true; point(i); });
addEventListener("mousedown", (e) => {
  if (!isOpen) return;
  if (e.button === 2) return back();
  if (e.button !== 0 || e.detail > 1) return; // the second half of a double click would fall on what has just opened
  mouse = e;
  const i = under(e);
  if (i >= 0) choose(i); else if (i === -1) back(); else close();
});
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keyup", (e) => { if (!isKey(e)) return; letGo = true; if (hold) close(); });
addEventListener("keydown", (e) => {
  if (!isOpen) return;
  if (e.key === "Escape" || (!hold && letGo && isKey(e) && !e.repeat)) close(); // held down, the key repeats: that says nothing
  else if (e.key === "Backspace") back();
  else if (!e.repeat && digit(e) >= 0) choose(digit(e));
  e.preventDefault();
});
// Widths are measured, so the letters must be there first; opened before that, it is drawn again.
Promise.all([document.fonts.load("600 17px Cinzel"), document.fonts.load("15px Spectral")]).then(() => { if (isOpen) draw(); }, () => {});
// The key was let go before the page had the keyboard: any later press of it closes.
setInterval(() => { if (isOpen) letGo = true; }, 600);
send("ready");
