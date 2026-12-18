import games from './data/games.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };

export const locales = { en, es, uk };
export const base = process.env.SITE_BASE ?? '/';
if (!['/', '/oigames.info/'].includes(base)) throw Error('Invalid SITE_BASE');

export const rules = games.flatMap(game =>
  Object.entries(locales).map(([lang, copy]) => ({
    lang, game, copy, path: lang + '/' + game.slug + '/rules/',
  }))
);
