(() => {
  "use strict";
  // Only UI strings and known analyzer warning templates are translated.
  // Never send or translate arbitrary email content.
  const english = {
  "Lokalna kontrola poczty": "Local email checks",
  "Sprawdzam bieżącą kartę…": "Checking the current tab…",
  "Odczytuję wynik": "Loading result",
  "Co warto wiedzieć": "What to know",
  "Wynik pojawi się po rozpoznaniu otwartej wiadomości.": "The result will appear once an open email is recognized.",
  "Co zrobić teraz": "What to do now",
  "Nie klikaj, dopóki PhishGuard nie sprawdzi widocznej wiadomości.": "Do not click until PhishGuard checks the visible message.",
  "Działania PhishGuard": "PhishGuard actions",
  "Otwórz szkolenie PhishGuard": "Open PhishGuard training",
  "Ustawienia i prywatność": "Settings and privacy",
  "Treść wiadomości jest analizowana lokalnie i nie jest zapisywana.": "Message content is analyzed locally and is not stored.",
  "Brak sygnałów objętych regułami nie potwierdza bezpieczeństwa wiadomości.": "An absence of rule-based warnings does not guarantee that the message is safe.",
  "Nie rozpoznano otwartej wiadomości": "No open email recognized",
  "Brak wyniku": "No result",
  "Otwórz wiadomość w Gmailu lub Outlooku. Brak wyniku nie oznacza, że wiadomość jest bezpieczna.": "Open an email in Gmail or Outlook. No result does not mean the message is safe.",
  "Obsługiwane są tylko widoczne wiadomości w Gmailu i Outlooku.": "Only visible messages in Gmail and Outlook are supported.",
  "Selektory mogą wymagać aktualizacji po zmianie interfejsu poczty.": "Changes to the email interface may require updates to the extension.",
  "Ryzyko niskie": "Low risk",
  "Ryzyko średnie": "Medium risk",
  "Ryzyko wysokie": "High risk",
  "Ryzyko nieznane": "Unknown risk",
  "{0} · otwarta wiadomość": "{0} · open email",
  "Wynik reguł lokalnych: {0}/100": "Local rule score: {0}/100",
  "Nie klikaj linków ani nie otwieraj załączników. Skontaktuj się z nadawcą innym, znanym kanałem.": "Do not click links or open attachments. Contact the sender through another trusted channel.",
  "Zatrzymaj się i sprawdź nadawcę oraz rzeczywiste adresy linków. Nie podawaj danych logowania.": "Pause and verify the sender and actual link addresses. Do not enter login details.",
  "Nie wykryto znanych sygnałów ostrzegawczych. Nadal sprawdź nadawcę i cel linków przed działaniem.": "No known warning signs were detected. Still verify the sender and link destinations before acting.",
  "Ustawienia PhishGuard": "PhishGuard settings",
  "PhishGuard · rozszerzenie poczty": "PhishGuard · email extension",
  "Ustawienia": "Settings",
  "Wybierz, jak rozszerzenie ma sprawdzać widoczne wiadomości w Gmailu i Outlooku.": "Choose how the extension checks visible emails in Gmail and Outlook.",
  "Działanie": "Behavior",
  "Włącz lokalną analizę": "Enable local analysis",
  "Wyłączenie usuwa ostrzeżenia i zatrzymuje sprawdzanie.": "Disabling removes warnings and stops checks.",
  "Powiadomienia systemowe": "System notifications",
  "Powiadom tylko po wykryciu wysokiego ryzyka.": "Notify only when high risk is detected.",
  "Czułość": "Sensitivity",
  "Próg ostrzeżeń": "Warning threshold",
  "Niższa — mniej ostrzeżeń": "Lower — fewer warnings",
  "Standardowa — domyślna": "Standard — default",
  "Wyższa — więcej ostrzeżeń": "Higher — more warnings",
  "Czułość zmienia próg oceny, nie reguły analizatora PhishGuard.": "Sensitivity changes the warning threshold, not the PhishGuard analysis rules.",
  "Zaufane domeny": "Trusted domains",
  "Jedna domena w wierszu": "One domain per line",
  "Sygnały przypisane do tej domeny i jej subdomen nie podnoszą wyniku. Inne przesłanki nadal są sprawdzane.": "Signals associated with this domain and its subdomains do not raise the score. Other indicators are still checked.",
  "Prywatność i ograniczenia": "Privacy and limitations",
  "Analiza działa w przeglądarce. Treść wiadomości, nadawca, temat, linki i nazwy załączników nie są wysyłane ani zapisywane w ustawieniach. Rozszerzenie nie łączy się z kontem pocztowym ani nie używa API Gmaila lub Outlooka.": "Analysis runs in your browser. Message content, sender, subject, links and attachment names are neither sent nor stored in settings. The extension does not connect to your mail account or use Gmail or Outlook APIs.",
  "Sprawdzane są tylko widoczne, otwarte wiadomości i nazwy widocznych załączników. Zawartość plików i zamknięte wiadomości nie są odczytywane. Zmiany interfejsów poczty mogą czasowo uniemożliwić rozpoznanie wiadomości.": "Only visible, open messages and visible attachment names are checked. File contents and closed messages are not read. Changes to email interfaces may temporarily prevent message recognition.",
  "Zapisz ustawienia": "Save settings",
  "Nieprawidłowa domena: {0}": "Invalid domain: {0}",
  "Nie udało się odczytać ustawień.": "Could not read settings.",
  "Wybierz jedną z dostępnych czułości.": "Choose one of the available sensitivity levels.",
  "Nie udało się zapisać ustawień. Spróbuj ponownie.": "Could not save settings. Try again.",
  "Ustawienia zapisano. Nie zawierają treści wiadomości.": "Settings saved. They do not contain message content.",
  "Sprawdź wpisane domeny.": "Check the entered domains.",
  "PhishGuard: wysokie ryzyko": "PhishGuard: high risk",
  "PhishGuard: średnie ryzyko": "PhishGuard: medium risk",
  "PhishGuard: niskie ryzyko": "PhishGuard: low risk",
  "PhishGuard — brak rozpoznanej wiadomości": "PhishGuard — no email recognized",
  "PhishGuard — otwórz wiadomość, aby ją sprawdzić": "PhishGuard — open an email to check it",
  "Wiadomość zawiera mocne sygnały ostrzegawcze. Nie otwieraj linków ani załączników.": "This message contains strong warning signs. Do not open links or attachments.",
  "Zamknij ostrzeżenie PhishGuard dla tej wiadomości": "Dismiss the PhishGuard warning for this message",
  "Zamknij": "Dismiss",
  "Zmień język na angielski": "Switch to Polish",
  "Nie udało się zapisać języka.": "Could not save language.",
  "Adres nadawcy jest podobny do domeny znanej marki.": "The sender address resembles a known brand domain.",
  "Domena podszywa się pod {0}": "Domain impersonates {0}",
  "Zaobserwowano „{0}”, podobne do „{1}”. Oficjalna domena wzorcowa: {2}. To mocna przesłanka podszywania się, ale sama nie dowodzi oszustwa.": "The address “{0}” resembles “{1}”. Official reference domain: {2}. This is a strong sign of impersonation but is not proof of fraud by itself.",
  "Nazwa {0} w nieoficjalnej domenie": "{0} brand name in an unofficial domain",
  "Host zawiera nazwę {0}, ale jego domena rejestrowalna to „{1}”, a nie oficjalna domena ({2}). Sama obecność nazwy marki nie potwierdza związku z usługą.": "The host contains the name {0}, but its registrable domain is “{1}”, not the official domain ({2}). A brand name in a domain does not establish a connection to that service.",
  "Link prowadzi przez skracacz": "Link uses a URL shortener",
  "Skrócony adres ukrywa docelowy URL w widocznym tekście. Analizator nie odwiedza linku, więc jego celu nie potwierdza.": "The shortened URL hides the destination in the visible text. The analyser does not open or resolve shortened links.",
  "Domena kończy się na .{0}": "Domain ends with .{0}",
  "Końcówka .{0} występuje w tym adresie. Sama końcówka nie dowodzi nadużycia, ale warto sprawdzić nadawcę i kontekst.": "The address ends in .{0}. This alone does not prove abuse, but it is worth checking the sender and context.",
  "Adres linku podszywa się pod stronę logowania lub weryfikacji": "Link address imitates a login or verification page",
  "Domena „{0}” łączy słowa związane z logowaniem lub bezpieczeństwem w nietypowej, wieloczłonowej nazwie hosta. Zweryfikuj adres przed kliknięciem.": "The domain “{0}” combines login or security terms in an unusual multi-part hostname. Verify the address before clicking.",
  "Marka w nazwie nadawcy nie pasuje do adresu": "The brand in the sender name does not match the address",
  "Nazwa nadawcy zawiera „{0}”, ale adres używa domeny „{1}”. Oficjalna domena wzorcowa: {2}. Nazwa wyświetlana może być ustawiona dowolnie, więc to przesłanka, nie dowód oszustwa.": "The sender name contains “{0}”, but the address uses the domain “{1}”. Official reference domain: {2}. A display name can be set arbitrarily, so this is a warning sign, not proof of fraud.",
  "Link używa nieszyfrowanego HTTP": "Link uses unencrypted HTTP",
  "Adres zaczyna się od http://, więc połączenie z witryną nie jest szyfrowane. To sygnał ostrożności, nie dowód oszustwa.": "The address starts with http://, so the connection is not encrypted. This is a reason for caution, not proof of fraud.",
  "Podejrzane podwójne rozszerzenie pliku": "Suspicious double file extension",
  "Nazwa „{0}” ma podwójne rozszerzenie, co bywa stosowane do maskowania prawdziwego typu pliku. Analizator nie otwiera ani nie bada załączników.": "The filename “{0}” has a double extension, which can disguise the true file type. The analyser does not open or inspect attachments.",
  "Widoczna nazwa załącznika .{0}": "Visible attachment filename ends in .{0}",
  "Widoczna nazwa kończy się na .zip. Archiwum może zawierać pliki niebezpieczne; analizator nie otwiera ani nie bada załączników.": "The visible name ends with .zip. The archive may contain dangerous files; the analyser does not open or examine attachments.",
  "Widoczna nazwa kończy się na .{0}, typie pliku, który może zawierać wykonywalną zawartość. Analizator nie sprawdza samego pliku.": "The visible filename ends in .{0}, a file type that can contain executable content. The analyser does not inspect the file itself.",
  "Widoczna nazwa dokumentu obsługującego makra": "Visible macro-enabled document filename",
  "Nazwa „{0}” wskazuje format dokumentu, który może obsługiwać makra. Sama nazwa nie potwierdza, że plik zawiera makra.": "The filename “{0}” indicates a document format that can support macros. The name alone does not prove that the file contains macros.",
  "Wiadomość zachęca do włączenia makr": "Message encourages macros to be enabled",
  "Treść prosi o włączenie makr lub aktywnej zawartości. Takie polecenie jest częstą techniką nadużyć, ale nie dowodzi, że załącznik jest złośliwy.": "The content asks you to enable macros or active content. This is a common abuse technique, but it does not prove that the attachment is malicious.",
  "Groźba blokady lub usunięcia konta": "Threat of blocking or removing your account",
  "Wiadomość straszy ograniczeniem dostępu, blokadą lub trwałym usunięciem konta. To częsta technika wywierania presji w atakach phishingowych.": "The message threatens to restrict access, block or permanently delete your account. Such pressure is common in phishing attacks.",
  "Silna presja czasu i wymuszanie natychmiastowej reakcji": "Strong time pressure and demand for immediate action",
  "Treść narzuca krótki termin lub wymaga natychmiastowego działania, aby utrudnić spokojną weryfikację wiadomości.": "The content imposes a short deadline or demands immediate action to make careful verification difficult.",
  "Prośba o weryfikację tożsamości, odblokowanie konta lub hasło": "Request to verify identity, unlock an account or provide a password",
  "Wiadomość zachęca do potwierdzenia tożsamości, odblokowania konta albo aktualizacji hasła. Nigdy nie wpisuj danych logowania przez link z maila.": "The message asks you to confirm your identity, unlock your account or update your password. Never enter login details through an email link.",
  "Ogólne powitanie": "Generic greeting",
  "Powitanie nie zwraca się do odbiorcy po imieniu. To słaby sygnał, który sam nie świadczy o oszustwie.": "The greeting does not address the recipient by name. This is a weak indicator and does not by itself establish fraud.",
  "Częsty błąd językowy": "Common language error",
  "Zapis „{0}” jest częstym błędem; poprawna forma to „{1}”. Błąd językowy jest słabą przesłanką i sam nie oznacza oszustwa.": "“{0}” is a common language error; the correct form is “{1}”. A language error is only a weak indicator and does not by itself establish fraud.",
  "Nie wykryto sygnałów objętych regułami. To nie potwierdza bezpieczeństwa wiadomości.": "No rule-based warnings were detected. This does not confirm that the message is safe.",
  "Ocena fraud modelu ({0}%) podniosła poziom ryzyka do „{1}”.": "The model's fraud score ({0}%) raised the risk level to “{1}”.",
  "Ocena fraud modelu nie obniża ani nie zmienia poziomu ustalonego przez reguły.": "The model's fraud score does not lower or override the risk level determined by rules.",
  "Ocena spam nie jest traktowana jako dowód oszustwa i nie podnosi tego wyniku.": "A spam score is not treated as evidence of fraud and does not increase the risk level.",
  "Ocena legitimate nie usuwa ani nie osłabia wykrytych ostrzeżeń.": "A legitimate classification does not remove or weaken detected warning signs.",
  "WYS": "HIGH",
  "ŚR": "MED",
  "N": "LOW"
};
  const language = value => value === "pl" ? "pl" : "en";
  const patterns = Object.keys(english).filter(key => /\{\d+\}/.test(key)).map(key => {
    const indices = [];
    const pattern = key.split(/(\{\d+\})/).map(piece => {
      const match = piece.match(/^\{(\d+)\}$/);
      if (match) { indices.push(Number(match[1])); return "([\\s\\S]*?)"; }
      return piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("");
    return { key, regex: new RegExp("^" + pattern + "$"), indices };
  });
  function t(lang, key, ...values) {
    const text = lang === "pl" ? key : (Object.hasOwn(english, key) ? english[key] : key);
    return text.replace(/\{(\d+)\}/g, (match, index) => values[Number(index)] === undefined ? match : String(values[Number(index)]));
  }
  function display(lang, value) {
    if (lang === "pl") return value;
    if (Object.hasOwn(english, value)) return english[value];
    for (const { key, regex, indices } of patterns) {
      const match = value.match(regex);
      if (match) {
        const args = [];
        indices.forEach((index, i) => { args[index] = match[i + 1]; });
        return t(lang, key, ...args);
      }
    }
    return value;
  }
  function applyDocument(lang, doc) {
    doc.documentElement.lang = lang;
    for (const element of doc.querySelectorAll("[data-i18n]")) element.textContent = t(lang, element.dataset.i18n);
    for (const element of doc.querySelectorAll("[data-i18n-aria]")) element.setAttribute("aria-label", t(lang, element.dataset.i18nAria));
    const button = doc.getElementById("language-toggle");
    const label = lang === "pl" ? "Zmień język na angielski" : "Switch to Polish";
    button.textContent = lang.toUpperCase();
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
    button.setAttribute("aria-pressed", String(lang === "pl"));
  }
  function bindLanguageToggle(doc, chromeApi, onChange, onError = () => {}) {
    let current = "en";
    const update = value => {
      current = language(value);
      applyDocument(current, doc);
      onChange(current);
    };
    chromeApi.storage.local.get({ language: "en" }, settings => {
      if (chromeApi.runtime.lastError) { onError(current); return; }
      update(settings.language);
    });
    chromeApi.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.language) update(changes.language.newValue);
    });
    doc.getElementById("language-toggle").addEventListener("click", () => {
      const next = current === "en" ? "pl" : "en";
      chromeApi.storage.local.set({ language: next }, () => {
        if (chromeApi.runtime.lastError) { onError(current); return; }
        update(next);
      });
    });
  }
  globalThis.PGI18n = Object.freeze({ language, t, display, bindLanguageToggle });
})();
