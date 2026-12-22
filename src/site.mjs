import games from './data/games.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };
import edition from './data/labyrinth/edition.json' with { type: 'json' };
import cards from './data/labyrinth/cards.json' with { type: 'json' };
import english from './data/labyrinth/en.json' with { type: 'json' };
import spanish from './data/labyrinth/es.json' with { type: 'json' };
import ukrainian from './data/labyrinth/uk.json' with { type: 'json' };

export { games };
export const editions = {
  [edition.id]: { ...edition, cards, translations: { en: english, es: spanish, uk: ukrainian } },
};
export const locales = { en, es, uk };
export const base = process.env.SITE_BASE ?? '/';
if (!['/', '/oigames.info/'].includes(base)) throw Error('Invalid SITE_BASE');

export const art = name => base + 'art/' + name;
export const origin = 'https://www.oigames.info';
export const featured = games.find(game => game.slug === 'labyrinth');
export const languages = (game, books = editions) => books[game.edition].languages;
export const rules = games.flatMap(game => languages(game).map(lang => ({
  lang, game, copy: locales[lang], path: lang + '/' + game.slug + '/rules/',
})));

// The printed root QR opens the catalog. Each game keeps its own cover URL.
export function routes(catalog = games, books = editions) {
  const pages = [];
  function add(path, view, game = featured, lang = null, code = null, alias = null) {
    pages.push({ path, view, game, lang, code, alias });
  }
  add('', 'catalog');
  add('lang/', 'lang');
  add('games/', 'catalog');
  for (const game of catalog) {
    const root = game.slug + '/';
    add(root, 'home', game);
    for (const lang of languages(game, books)) {
      const prefix = lang + '/' + root;
      add(prefix, 'home', game, lang);
      for (const view of ['rules', 'cards', 'turn', 'print']) {
        add(prefix + view + '/', view, game, lang);
      }
      for (const code of Object.keys(books[game.edition].cards)) {
        add(prefix + 'cards/' + code.toLowerCase() + '/', 'card', game, lang, code);
      }
    }
  }
  for (const path of ['rules/', 'rules/labyrinth/']) {
    add(path, 'rules', featured, 'en', null, 'legacy');
  }
  for (const suffix of ['', 'rules/']) {
    add('ua/labyrinth/' + suffix, suffix ? 'rules' : 'home', featured, 'uk', null, 'uk');
  }
  // Case-insensitive hosts use the lower-case document for both spellings.
  if (process.platform !== 'win32' || import.meta.env?.DEV) {
    add('LANG/', 'lang', featured, null, null, 'lang/');
    add('LABYRINTH/', 'home', featured, null, null, 'labyrinth/');
  }
  return pages;
}

export function guide(page, lang) {
  const { game, view, code } = page;
  const book = editions[game.edition];
  const { text, titles } = book.translations[lang];
  const t = locales[lang];
  const roomName = id => {
    const key = book.cards[id].effect;
    return key ? text[key].short.split(' · ').at(-1) : t.standard;
  };
  const title = { rules: t.rules, lang: t.choose, catalog: t.catalog, print: t.print,
    turn: t.start, cards: t.index, card: code && code + ' · ' + roomName(code) }[view];
  const suffix = view === 'card' ? 'cards/' + code.toLowerCase() + '/' :
    ['rules','cards','turn','print'].includes(view) ? view + '/' : '';
  const home = base + lang + '/' + game.slug + '/';
  return {
    page, lang, book, text, titles, t, roomName, home, suffix,
    title: [title, view !== 'catalog' && text.BOOK.short, 'OI Games'].filter(Boolean).join(' - '),
    card: id => home + 'cards/' + id.toLowerCase() + '/',
    localized: l => base + l + '/' + game.slug + '/' + suffix,
  };
}
