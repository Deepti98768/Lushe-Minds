# Lushe Minds — Marketing Website

Static marketing site for **Lushe Minds** (mindful parenting & emotional wellness app).  
Built for Razorpay Live activation review at **www.lusheminds.com**.

## Pages

| Route       | Purpose                      |
|-------------|------------------------------|
| `/`         | Landing page — hero, features, How It Works, LM Plus, Expert bio, CTA |
| `/privacy`  | Privacy Policy (verbatim from backend seed) |
| `/terms`    | Terms of Service (verbatim from backend seed) |
| `/refund`   | Refund & Cancellation Policy (verbatim from backend seed) |
| `/contact`  | Support contact info, hours, emergency notice |

## Tech Stack

- **Vite 8** + **React 19** + **React Router 7**
- **Tailwind CSS 3.4** (pastel design system)
- **Lucide React** icons
- Google Fonts: Playfair Display (headings), Nunito (body)

## Legal Content

Legal page content is **baked at build time** — no runtime backend calls.  
Content was fetched once from the backend's `/api/legal/{key}` endpoints and hardcoded into the React components.  
To update legal content: edit the component files in `src/pages/` and rebuild.

## Development

```bash
cd /app/frontend
yarn dev          # Vite dev server on port 3000
```

## Build

```bash
cd /app/frontend
yarn build        # Outputs to /app/frontend/dist/
```

The `dist/` folder is a fully static site ready for deployment to any static host (Vercel, Netlify, S3, etc.).

## SEO & Deploy

- `public/robots.txt` — allows all crawlers
- `public/sitemap.xml` — all 5 routes listed
- `public/favicon.ico` + `icon-192.png` + `icon-512.png`
- OG meta tags on every page
- Responsive: 375px mobile through 1440px+ desktop
