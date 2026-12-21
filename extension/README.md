# PhishGuard — email protection extension

A bilingual Manifest V3 extension for Chrome/Edge, Firefox, and Safari (via Xcode conversion). It checks only the visible, open Gmail or Outlook message locally; no mailbox connection, email API, or message upload.

## Getting started

Install repository dependencies, then run:

```sh
pnpm --filter @workspace/phishing-safety run extension:build
sh extension/package.sh
```

Open your browser's extensions page, enable developer mode, and load the unpacked `extension` directory in Chrome/Edge. The packaging script also creates Firefox and Safari packages and copies all three ZIPs into `artifacts/phishing-safety/public/`. Firefox can load its temporary add-on via `about:debugging`; Safari uses the included Xcode conversion helper.

The popup and settings offer an EN/PL toggle; English is the default. The choice is stored locally, separately from the website. It updates warning banners, badges, notifications and analysis explanations without changing the underlying risk scores. Browser-managed metadata follows the browser's locale.

Only the open message and visible attachment names are checked. The extension does not read attachment contents, closed emails, or store message data. The absence of a warning does not prove a message is safe.

## Test

```sh
pnpm --filter @workspace/mail-safety exec tsx --test ../../extension/test/*.test.ts
```

---

# PhishGuard — rozszerzenie do poczty

Dwujęzyczne rozszerzenie Manifest V3 dla Chrome, Microsoft Edge, Firefox i Safari (po konwersji Xcode). Domyślny język to angielski; wybierz EN/PL w panelu lub ustawieniach. Sprawdza lokalnie tylko widoczną, otwartą wiadomość w Gmailu lub Outlooku. Nie łączy kont pocztowych i nie wysyła analizowanej treści.

## Przygotowanie

W katalogu głównym repozytorium zbuduj wspólny analizator:

```sh
pnpm --filter @workspace/phishing-safety run extension:build
```

To tworzy `extension/analyzer.js`, który zawiera ten sam moduł reguł `@workspace/mail-safety`, z którego korzysta sekcja „Sprawdź maila”.

## Instalacja w Chrome lub Edge

1. Zbuduj analizator poleceniem z poprzedniej sekcji.
2. Otwórz `chrome://extensions` w Chrome albo `edge://extensions` w Edge.
3. Włącz „Tryb dewelopera”.
4. Wybierz „Załaduj rozpakowane” i wskaż katalog `extension`.
5. Otwórz wiadomość w Gmailu albo Outlooku. Kliknij ikonę PhishGuard, aby zobaczyć wynik i zalecenia.

Po zmianach w kodzie użyj przycisku „Odśwież” na stronie rozszerzeń. Jeśli interfejs Gmaila lub Outlooka się zmieni, rozszerzenie może nie rozpoznać wiadomości; w takim przypadku nie pokazuje wyniku jako bezpiecznego.

## Ustawienia

Popup prowadzi do ustawień. Możesz wyłączyć analizę, ustawić jej czułość, wyłączyć powiadomienia wysokiego ryzyka i dodać zaufane domeny. Sygnały przypisane do domeny z listy i jej subdomen nie podnoszą wyniku. Pozostałe sygnały nadal są sprawdzane.

## Prywatność

- Wiadomość jest odczytywana z widocznego DOM otwartej karty i analizowana lokalnie w przeglądarce.
- Rozszerzenie nie używa API Gmaila ani Outlooka, OAuth, serwera analizy ani żądań sieciowych z danymi wiadomości.
- Treść wiadomości, nadawca, temat, linki i nazwy załączników nie są zapisywane w magazynie rozszerzenia. Ustawienia przechowują wyłącznie preferencje i listę zaufanych domen.
- Rozszerzenie nie odczytuje zamkniętych wiadomości ani zawartości załączników. Sprawdza tylko widoczne nazwy plików.
- Brak ostrzeżeń nie potwierdza autentyczności ani bezpieczeństwa wiadomości.
- Dozwolone hosty ograniczają się do `mail.google.com`, `outlook.live.com`, `outlook.office.com`, `outlook.office365.com` i `outlook.cloud.microsoft`.

## Utworzenie ZIP

Z katalogu głównego repozytorium uruchom:

```sh
sh extension/package.sh
```

Archiwum powstanie w `extension/build/phishguard-extension.zip` oraz zostanie skopiowane do `artifacts/phishing-safety/public/phishguard-extension.zip` na potrzeby pobierania bezpośrednio z aplikacji webowej PhishGuard. Zawiera tylko pliki wymagane przez rozszerzenie i README, bez zależności, danych testowych ani plików deweloperskich.

## Weryfikacja lokalna

Testy analizatora i ekstrakcji wiadomości:

```sh
pnpm --filter @workspace/mail-safety exec tsx --test ../../extension/test/*.test.ts
```
