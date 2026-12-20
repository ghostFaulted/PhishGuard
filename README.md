# PhishGuard

A phishing-awareness and email-risk assessment prototype built during **Make IT Real**, a two-day Design Thinking and AI prototyping workshop organised by Fundacja Kanał Studencki and Plus Jeden Poznań on 17–18 December 2026. A team used Replit's AI-assisted development workflow to turn a real cybersecurity challenge into a working prototype.

## What it does

- **Learn:** interactive training demonstrates how to inspect a sender, links, message content and other warning signs.
- **Practise:** a simulated inbox presents phishing and legitimate examples, with feedback and an example completion certificate for successful attempts.
- **Check a message:** inspect pasted email content or a screenshot using risk indicators, OCR and an optional AI classifier. Results are advisory, not a guarantee of safety.
- **Browser extension:** a Manifest V3 extension checks the currently visible Gmail or Outlook message locally in the browser, without connecting to a mailbox account or sending the message to a server. See [extension documentation](extension/README.md).

The prototype was designed for educational use rather than as a replacement for enterprise email security. Never paste real confidential messages, personal details, or credentials into a public demo.

## Architecture

| Component | Technology |
|---|---|
| Web application | React, TypeScript, Vite, Tailwind CSS |
| API | Express, TypeScript, Zod |
| Simulation persistence | PostgreSQL, Drizzle ORM |
| Message analysis | Shared deterministic rules; optional AI classifier |
| OCR | Tesseract / Tesseract.js |
| Browser extension | Manifest V3, browser DOM integration |

### Repository layout

- `artifacts/phishing-safety` — application UI, training, simulation, risk report and extension downloads.
- `artifacts/api-server` — simulation sessions/evaluation, analysis, OCR and scenario administration API.
- `lib/mail-safety` — reusable email-risk rules shared by the website and extension.
- `lib/db` — database schema and seeded training scenarios.
- `lib/api-spec`, `lib/api-client-react`, `lib/api-zod` — API contract and generated clients.
- `extension` — browser extension source and packaging.
- `artifacts/phishguard-deck` — presentation artifact from the workshop.

## Development

The repository is a pnpm workspace and was developed with Node.js 24 and PostgreSQL 16. Use a disposable local development database; never use the workshop's production database for development. Install Tesseract and ImageMagick if exercising server-side OCR.

```sh
pnpm install --frozen-lockfile
export DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/phishguard_dev'
pnpm --filter @workspace/db run push
PORT=5000 pnpm --filter @workspace/api-server run dev
```

In another terminal, with the same workspace dependencies:

```sh
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/phishing-safety run dev
```

The original Replit deployment routes the frontend and `/api` together under one origin. For local full-stack testing, configure a development reverse proxy for `/api` to port 5000 and the frontend to port 5173. Never commit credentials or admin configuration changes. Simulation scenarios are seeded by the API at startup.

### Checks

```sh
pnpm run typecheck
pnpm --filter @workspace/mail-safety run test
pnpm --filter @workspace/api-server run test:ocr
pnpm --filter @workspace/api-server run test:admin
pnpm --filter @workspace/phishing-safety run extension:build
```

The browser extension can be loaded unpacked from `extension` following its README. To create a distributable ZIP, run `sh extension/package.sh` from the repository root.

## Credits

PhishGuard is a team project created at Make IT Real, with AI-assisted implementation in Replit, not a single-author product. See the [organiser's event announcement](https://pl.linkedin.com/posts/kanal-studencki_makeitreal-pozna%C5%84wspiera-plusjeden-activity-7538875808333950976-ZOFQ) and repository commit history for context.

## Language

The web application starts in English and can be switched to Polish using the
PL/EN control next to the home and theme buttons. The preference is stored in
the browser. Switching language reloads the route; unfinished simulation
sessions restart, while saved progress and attempt limits remain intact.

The simulation API defaults to English and accepts `Accept-Language: pl`
for the original Polish wording. An English overlay covers the 89 seed
scenarios without inserting duplicate records or changing their grading,
identifiers, URLs or evidence. Custom or subsequently edited Polish content
falls back to its original wording until a corresponding translation is added.
The downloaded extension also defaults to English. Its EN/PL control in the popup and settings changes the popup, warnings, badges and notifications. The extension stores its own language preference locally, independently of the website. Browser-managed extension metadata follows the browser locale.
