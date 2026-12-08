# Innehållsflytt

Källa: https://bullerbyn1.bostadsratterna.se/ (inventerad 2026-12-08).
Designreferens: https://barafiber.se/ och https://github.com/lineaalba2/barafiber.

## Hämtat direkt

Startsida, nyheter, felanmälan, föreningens navigationssida, energideklarationer, försäkring/skadedjur, integritetspolicy, mäklarinformation, stadgar och styrelse. Text och dokument-URL:er har sparats. PDF-innehållet kunde inte kopieras innan servern blev otillgänglig.

## Återskapat från offentligt sökindex

Området, årsredovisningar 2020–2025, årsstämmor, avfallshantering, bygga/renovera, trivselregler, underhåll och andrahandsuthyrning. Kontaktformulärets funktioner inventerades separat. Sökindex kan vara äldre än originalet; fullständig avstämning ska göras mot den levande sajten när den svarar igen.

## Återstår

- Hämta originaltext för elbilsladdning. Sidan innehåller tills vidare en uttrycklig hänvisning.
- Hämta hela sidan Nyttiga dokument; bara tre dokument har kunnat identifieras via index.
- Hämta samtliga PDF-filer, inklusive energideklarationer, garantier, stadgar, integritetspolicy och årsredovisningar.
- Hämta blanketter för om-/tillbyggnad, häck/höjdregler samt andrahandsuthyrning.
- Hämta områdets foton (fem bilder) och bevara fullständiga instruktionslänkar på underhållssidan. Drönarfilmens YouTube-länk är bevarad.
- Stäm av originalets uppgifter om besiktning: mäklarsidan säger ”planeras 2025”, medan felanmälanssidan säger ”genomfördes 2025”. Ingen ny sakuppgift har antagits för att lösa motsägelsen.
- Originalets generella sidomodul med ”Vad går månadsavgiften till?” och Bostadsrätternas externa nyhetsflöde är ännu inte återskapade.
- Kontaktformulärets direktleverans och bilagor måste aktiveras och testas med riktiga anslutningar. E-postprogrammet fungerar som reserv.

## Fortsätt importen

```sh
npm run migrate
npm run check
```

Importen hämtar offentliga originalsidor, bevarar sidvägar, skriver om kända gamla node-länkar, kopierar PDF-filer och bilder och ger en rapport i `work/migration/report.json`. Misslyckade hämtningar lämnar tidigare sparat innehåll kvar. Granska diffen innan publicering. `fallbackOnly`-sidor ersätts när deras original kan hämtas.

Gamla inloggnings- och lösenordsåterställningsfunktioner migreras inte eftersom beställaren bekräftat att allt relevant innehåll är offentligt. SBC Hemma länkas fortsatt som medlemsportal.
