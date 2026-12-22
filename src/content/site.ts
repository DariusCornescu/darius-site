// The public address of the site. Set NEXT_PUBLIC_SITE_URL in the deployment. Without it, a
// Vercel deployment still knows its own production domain (server side only).
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL
const address =
  process.env.NEXT_PUBLIC_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : 'http://localhost:3000')

export const site = {
  url: address.replace(/\/+$/, ''),
  // Browser chrome and share pictures cannot read CSS variables, so these repeat
  // src/design/tokens.css. site.test.ts fails when the two drift apart.
  palette: {
    bg: '#131b20',
    fg: '#f3efe5',
    fgSoft: '#c1c6c5',
    signal: '#ff7146',
  },
}
