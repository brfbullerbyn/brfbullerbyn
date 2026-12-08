# Brf Bullerbyn 1 i Bara

Föreningens nya hemsida, byggd för den befintliga Cloudflare Workern `brfbullerbyn`. Statisk HTML med en liten Worker för valfri utökad Drive-sökning och kontaktformulär. Formen utgår från Bara Fibers mörka blå färger, gröna accenter och tydliga genvägar.

## Status 2026-12-08

- 25 sidor, responsiv meny, sökning, dokumentfilter, felanmälan, kontaktförhandsgranskning och 404-sida.
- 21 identifierade dokumentlänkar från den tidigare hemsidan.
- Den offentliga protokollmappen visas direkt från Google Drive. Google Docs och nya uppladdningar visas utan ett nytt webbbygge. Mappens nuvarande protokoll har verifierats offentligt.
- Innehållsflytten är **inte färdig**: originalservern slutade acceptera anslutningar under inventeringen. PDF-filer och foton är ännu inte kopierade, sidan om elbilsladdning behöver hämtas och vissa blanketter/instruktionslänkar återstår. Länkarna till originalen är bevarade men kan vara otillgängliga så länge den servern är nere. Se `MIGRATION.md`.
- Kontaktsidan öppnar tills vidare ett förberett mejl i besökarens e-postprogram. Serverleverans med bilaga kräver inställningarna nedan. Sidan påstår aldrig att ett mejl skickats när bara e-postprogrammet öppnats.
- Ingen medlemsinloggning behövs för det migrerade innehållet enligt beställningen. SBC Hemma finns kvar som extern medlemsportal.

## Köra och kontrollera

Kräver Node.js 22 eller senare.

```sh
npm ci
npm run dev
# http://localhost:8787
npm run check
npx wrangler deploy --dry-run --outdir work/deploy
```

`npm run check` bygger HTML, kör backendtester och kontrollerar interna länkar. Antalet kvarvarande länkar till den gamla sajten rapporteras separat; godkända kodtester innebär inte att innehållsflytten är färdig.

## Redigera innehåll

- `content/pages.json`: importerad text, dokument och källhänvisningar.
- `content/additional.json`: kompletterande sidor och redaktionell text. `fallbackOnly` används bara tills en originalsida kunnat hämtas.
- `scripts/build.mjs`: sidmallar, navigation och startsida.
- `public/assets/site.css` och `site.js`: utseende och interaktioner.
- `src/worker.js`: API för dokument och kontakt.
- `public/`: publicerade filer. HTML och sökindex genereras; ändra källfilerna ovan och kör `npm run build`.

## Google Drive

Rotmapp: https://drive.google.com/drive/folders/1Ps6MvF0I2VYaoGXXYar16ZYRT1X3qt0S

Lägg de offentliga protokollen i mappen. Mappvyn på `/dokument` läser direkt från Google Drive vid sidöppning och kräver ingen API-nyckel eller schemalagd automation. Mappen och avsedda filer behöver vara delade med **Alla med länken – Läsbehörig**. Google behåller originalfilerna och sköter visningen. Undermappar kan öppnas i mappvyn.

### Valfri integrerad sökning i Drive-filer

Bara Fibers lösning använder Google Drive API med en API-nyckel som heter `GOOGLE_API_KEY` i det repots Actions-secrets. Hemliga nycklar går inte att läsa tillbaka via GitHub. Ingen nyckel har kopierats mellan projekten.

Om protokollen även ska ingå i hemsidans egna namn- och kategorifilter:

1. Använd en Google Cloud-nyckel med Google Drive API aktiverat och begränsad till detta API.
2. Spara nyckeln i Cloudflare som `GOOGLE_DRIVE_API_KEY` (inte i Git):

```sh
npx wrangler secret put GOOGLE_DRIVE_API_KEY
```

API:t läser offentliga filer rekursivt i upp till fem nivåer, hanterar paginering och cachar listan i fem minuter. Native Google Docs-länkar bevaras. Genvägar följs inte. Ett fel i någon del ger felstatus i stället för en ofullständig lista. Mappvyn finns kvar som reserv om API:t fallerar. Inga privata filer publiceras genom servicekonton eller användartoken.

## Kontaktformulär med bilaga

Utan konfiguration används ett förberett `mailto:`-mejl. Bilagor läggs då till i besökarens e-postprogram.

För serverleverans stöds Resend och Cloudflare Turnstile. Använd en verifierad avsändardomän i Resend. Mottagaren är fast `brfbullerbyn@gmail.com`; besökarens adress används som Reply-To. Skapa Turnstile för sajtens faktiska hostname.

Lägg följande värden som Cloudflare Worker-secrets:

```sh
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put CONTACT_FROM
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put TURNSTILE_SITE_KEY
```

`CONTACT_FROM` har formatet `Brf Bullerbyn <webb@din-verifierade-domän>`.

När alla fyra finns aktiveras direktleverans och bilagefält automatiskt. Backend validerar origin, obligatoriska fält, filtyp, 10 MB filstorlek, begäransstorlek och Turnstile-token med hostname/action. Leverans bekräftas först efter att e-postleverantören accepterat meddelandet. Personuppgifter och bilagor lagras inte av applikationen. Integritetspolicyn behöver beskriva de faktiska leverantörerna innan denna leveransfunktion tas i bruk.

Testerna använder simulerade leverantörssvar och skickar inga riktiga mejl. En riktig leverans behöver verifieras efter konfigurering.

## Publicering

Repot är enligt den befintliga konfigurationen anslutet till Cloudflare Workers Builds; push till `main` publiceras automatiskt. Wrangler kör `npm run build` som byggsteg. Behåll Workernamnet `brfbullerbyn`.

Cloudflare: https://dash.cloudflare.com/08eb89b23a86869dbf12696673062ff4/workers/services/view/brfbullerbyn/production

Manuell publicering om Git-integrationen inte används:

```sh
npx wrangler login
npm run deploy
```

Domän/DNS har inte ändrats. Den gamla webbplatsen ska kunna användas parallellt tills flytten är verifierad.
