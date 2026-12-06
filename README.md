# Brf Bullerbyn 1 i Bara

Föreningens webbplats. Statisk sajt som publiceras som en Cloudflare Worker med static assets.

## Struktur

- `public/` – allt som publiceras (HTML, CSS, JS, bilder). `public/index.html` är startsidan.
- `public/404.html` – visas för sidor som inte finns.
- `wrangler.jsonc` – Cloudflare-inställningar (Worker-namn, var filerna ligger).

## Publicering

Repot är kopplat till Cloudflare Workers Builds. Varje push till `main` byggs och publiceras automatiskt.
Bygget och loggar syns i Cloudflare under Workers & Pages → brfbullerbyn → Deployments.

## Köra lokalt

```sh
npm install
npm run dev
```

Sajten körs då på http://localhost:8787.

## Publicera manuellt (behövs normalt inte)

```sh
npx wrangler login
npm run deploy
```
