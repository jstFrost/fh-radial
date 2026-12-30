# fh-radial

A radial menu for ArcaneMP servers that run [Foundations](https://github.com/arcane-mp/foundations): one key, a ring of entries, and submenus. An entry runs a chat command, so it opens **any** script that has one, or raises an event. Other scripts can add their own entries.

Free and open source (MIT). It needs only `hmp-core` and `hmp-lib`. Questions and bug reports: open an issue or write on [Discord](https://discord.gg/85mqp5gXMh).

![The menu](docs/menu.webp)

The entries in the picture are only an example. The menu is yours to fill: put in whatever you want, with your own names, icons, commands and submenus.

- Hold **B** to keep it open and click an entry; letting go closes it. Set `"hold": false` to open and close it with a press instead. Players can change the key on the game's Controls page.
- An entry's number works too (1 to 8, clockwise from the top). The centre and the right mouse button go back; `Esc` or a click outside close it.
- Entries can be kept for the staff, a job or a house, and are hidden when the script they need is not installed.
- More than eight entries? The last place opens the rest.
- Seven languages: English, Italian, French, German, Spanish, Portuguese and Greek.

## Install

1. Put the `fh-radial` folder in the server's `resources` folder.
2. Start the server. `data/fh-radial.json` is made the first time, with entries for the inventory, the emotes, the house points, reports (`fh-adminmenu`) and the staff menu.
3. Change that file as you like, then type `/radial reload` in the game (group `admin`, or an `admin` or `owner` of `afk-adminmenu`), or restart the server.

## Settings

```json
{
  "language": "en",
  "key": "b",
  "hold": true,
  "entries": [
    { "id": "inventory", "label": "{inventory}", "icon": "locked-chest", "command": "/inventory", "needs": ["fh-inventory", "hmp-inventory"] },
    { "id": "clothes", "label": "Clothes", "icon": "robe", "items": [
      { "id": "hat", "label": "Hat", "icon": "pointy-hat", "command": "/hat" },
      { "id": "gloves", "label": "Gloves", "icon": "gloves", "command": "/gloves" }
    ] },
    { "id": "auror", "label": "Auror", "icon": "police-badge", "command": "/auror", "job": "auror", "duty": true }
  ]
}
```

`language` is `en`, `it`, `fr`, `de`, `es`, `pt` or `el`. `key` is the key players start with. Check that the game does not use it. `hold`: the menu is there only while the key is held down.

Every entry has:

| Field | |
| --- | --- |
| `id` | Its name, used once in the whole menu: letters, digits, `-` and `_`. |
| `label` | What players read. A text, a text for each language (`{ "en": "Hat", "it": "Cappello" }`), or one of ours, translated: `{inventory}`, `{emotes}`, `{points}`, `{report}`, `{staff}`. |
| `icon` | One of the icons in `ui/icons.js`, such as `owl`, `cauldron`, `spell-book`, `magic-broom`. |
| `description` | Optional: a short line shown in the centre. Written like `label`. |

and exactly one of these:

| Field | |
| --- | --- |
| `command` | A chat command, sent as if the player had typed it. The script that owns it checks who may use it. |
| `items` | A list of entries: a submenu. |
| `event` | A server event, raised as `(player, data)`. |
| `clientEvent` | An event on the player's own client, raised with `data` as JSON text. |

`event` and `clientEvent` take an optional `data`.

Who sees an entry (all optional; an entry with several needs all of them; a list means any of them):

| Field | |
| --- | --- |
| `needs` | A resource, or a list. |
| `group` | An `hmp-core` group, such as `admin`. With `grade`, at least that grade. |
| `job` | An `hmp-jobs` job. With `grade`, at least that grade; with `"duty": true`, only on duty. |
| `house` | `Gryffindor`, `Hufflepuff`, `Ravenclaw` or `Slytherin`. |

An entry with a mistake is left out, and the server's console says why.

## For other scripts

On the server:

```js
function addToMenu() {
  const { menu } = Imports.get("fh-radial");
  menu.add({
    resource: "my-script",          // your resource: its entries go when it stops
    id: "my-script.owl",
    label: { en: "Owl post", it: "Posta via gufo" },
    icon: "owl",
    parent: "clothes",              // optional: the id of a submenu
    canSee: (player) => true,       // optional, may be async
    onSelect: (player) => player.sendChat("Hoo!"),
  });
}
try { addToMenu(); } catch (_) {}            // fh-radial is already there
Events.on("fh-radial:ready", addToMenu);     // or it starts later
```

`menu.add` takes the fields of the settings too, returns a function that takes the entry away, and throws if something is wrong. Adding the same `id` again replaces it. `menu.remove(id)` takes an entry away. List `fh-radial` as an optional dependency in your `package.json`.

What a player may use is checked on the server when the menu opens, and again before `onSelect` or `event` run. A `clientEvent` runs on the player's own machine: check anything that matters on the server.

## Licences

Code: MIT. Icons: [Game-icons](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), see `ui/LICENSE-game-icons.txt`. Fonts: Cinzel and Spectral, SIL Open Font License, in `ui/fonts`.
