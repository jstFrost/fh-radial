"use strict";
// Everything the players read, by language. [one, many]: the words for one and for more; {n} is filled in.
const LANGS = { en: require("./lang/en.js"), it: require("./lang/it.js"), fr: require("./lang/fr.js"), de: require("./lang/de.js"), es: require("./lang/es.js"), pt: require("./lang/pt.js"), el: require("./lang/el.js") };
// An unknown or missing language, or a line it does not have, is English.
const known = (language) => (Object.hasOwn(LANGS, language) ? language : "en");
const pageOf = (language) => ({ ...LANGS.en.page, ...LANGS[known(language)].page, locale: known(language) });
const entryName = (language, word) => { const of = (l) => (Object.hasOwn(LANGS[l].entries, word) ? LANGS[l].entries[word] : ""); return of(known(language)) || of("en"); };
module.exports = { LANGS, LANGUAGES: Object.keys(LANGS), pageOf, entryName };
