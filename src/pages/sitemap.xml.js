import { routes, base, origin } from '../site.mjs';

export const GET = () => {
  const links = routes().filter(p => !p.alias).map(p =>
    '<url><loc>' + origin + base + p.path + '</loc></url>');
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    links.join('\n') + '\n</urlset>', { headers: { 'Content-Type': 'application/xml' } });
};
