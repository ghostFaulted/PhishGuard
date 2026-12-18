import { db } from "./client";
import { getScenarioContentHash } from "./scenario-hash";
import {
  scenarioContentSchema,
  simulationScenariosTable,
  type ScenarioContent,
} from "./schema/simulation-scenarios";
import { csvSimulationSeedScenarios } from "./simulation-seed-csv";

const coreSimulationSeedScenarios: ScenarioContent[] = [
  // =========================================================================
  // BEGINNER — SAFE (12)
  // =========================================================================
  {
    senderName: "Miejska Biblioteka — informacja",
    senderEmail: "powiadomienia@biblioteka.example.invalid",
    senderExplanation:
      "Adres nadawcy i treść wiadomości są spójne ze zwykłym powiadomieniem o odbiorze rezerwacji.",
    recipient: "czytelnik@example.invalid",
    subject: "Zarezerwowana książka czeka na odbiór",
    body: "Dzień dobry,\n\nZarezerwowana pozycja „Historia kryptografii” jest gotowa do odbioru w Filii nr 4 do najbliższego piątku.\n\nPrzed wizytą warto sprawdzić aktualne godziny otwarcia placówki. Na tę wiadomość nie trzeba odpowiadać.\n\nPozdrawiamy,\nMiejska Biblioteka Publiczna",
    receivedAt: "Dzisiaj, 09:10",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak presji i żądania danych",
        explanation: "Wiadomość informuje o terminie odbioru, nie grozi karą i nie wymaga podawania żadnych danych.",
      },
      {
        title: "Brak podejrzanych linków",
        explanation: "Treść nie kieruje do formularza logowania ani płatności.",
      },
    ],
    tips: [
      "Jeśli chcesz sprawdzić status wypożyczeń, wejdź samodzielnie do katalogu biblioteki.",
    ],
    category: "usługi publiczne",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Przychodnia Rodzinna — rejestracja",
    senderEmail: "rejestracja@przychodnia-rodzinna.example.invalid",
    senderExplanation:
      "Nadawca przesyła neutralne przypomnienie o wizycie bez ujawniania wrażliwych danych i bez linków do logowania.",
    recipient: "pacjent@example.invalid",
    subject: "Przypomnienie o wizycie — czwartek, 15:00",
    body: "Dzień dobry,\n\nPrzypominamy o umówionej wizycie w czwartek o godz. 15:00 w gabinecie nr 12.\n\nW przypadku konieczności zmiany terminu prosimy o kontakt telefoniczny z rejestracją pod numerem znanym z wizytówki przychodni.\n\nZespół rejestracji",
    receivedAt: "Wczoraj, 16:05",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Bezpieczny kanał kontaktu",
        explanation: "Wiadomość odsyła do znanego numeru rejestracji zamiast narzucać nowy link lub numer.",
      },
      {
        title: "Ochrona prywatności",
        explanation: "Treść nie zawiera szczegółów medycznych ani prośby o numer PESEL.",
      },
    ],
    tips: [
      "Nigdy nie podawaj numeru PESEL ani danych medycznych w odpowiedzi na niezweryfikowany e-mail.",
    ],
    category: "zdrowie",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Dział kadr — Firma",
    senderEmail: "kadry@firma.example.invalid",
    senderExplanation:
      "Wewnętrzny adres w firmowej domenie i rutynowa prośba zgodna z obiegiem dokumentów w zespole.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Plan urlopów na przyszły kwartał",
    body: "Cześć,\n\nPrzypominamy o uzupełnieniu wstępnego planu urlopów na przyszły kwartał do końca tego tygodnia.\n\nFormularz jest dostępny w firmowym intranecie w zakładce Kadry i płace.\n\nPozdrawiamy,\nDział kadr",
    receivedAt: "Wczoraj, 14:32",
    links: [
      {
        label: "Otwórz firmowy intranet",
        url: "https://intranet.firma.example.invalid/kadry/urlopy",
        httpsNote: "Link prowadzi do spójnej poddomeny firmowej (domena .invalid jest fikcyjna na potrzeby symulacji).",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Spójna domena nadawcy i linku",
        explanation: "Zarówno adres nadawcy, jak i link korzystają z tej samej domeny firma.example.invalid.",
      },
      {
        title: "Realistyczny kontekst",
        explanation: "Wiadomość nie wywiera panicznej presji ani nie prosi o podanie hasła w treści odpowiedzi.",
      },
    ],
    tips: [
      "Wewnętrzne linki zawsze porównuj z domeną, z której korzystasz na co dzień w pracy.",
    ],
    category: "praca",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Kurier Ekspres — status przesyłki",
    senderEmail: "status@kurierekspres.example.invalid",
    senderExplanation:
      "Standardowe powiadomienie o doręczeniu paczki z pasującej domeny bez prośby o dopłatę.",
    recipient: "odbiorca@example.invalid",
    subject: "Przesyłka nr KE-904218 została doręczona",
    body: "Dzień dobry,\n\nInformujemy, że przesyłka o numerze KE-904218 została dzisiaj doręczona do wybranego punktu odbioru.\n\nKod odbioru znajdziesz w aplikacji mobilnej przewoźnika. Nie wymagamy żadnych dodatkowych opłat.\n\nKurier Ekspres",
    receivedAt: "Dzisiaj, 11:18",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak żądania dopłaty",
        explanation: "Wiadomość wyłącznie informuje o doręczeniu i odsyła do aplikacji przewoźnika.",
      },
      {
        title: "Brak linków do formularzy płatności",
        explanation: "Nadawca nie wymusza kliknięcia ani logowania przez e-mail.",
      },
    ],
    tips: [
      "Status przesyłek najbezpieczniej sprawdzać w oficjalnej aplikacji przewoźnika.",
    ],
    category: "dostawa",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Dom Kultury — zapisy",
    senderEmail: "warsztaty@domkultury.example.invalid",
    senderExplanation:
      "Neutralne potwierdzenie zapisu na bezpłatne warsztaty bez próby wyłudzenia danych lub płatności.",
    recipient: "uczestnik@example.invalid",
    subject: "Potwierdzenie zapisu na sobotnie warsztaty fotograficzne",
    body: "Dzień dobry,\n\nDziękujemy za zgłoszenie na otwarte warsztaty fotografii miejskiej.\n\nSpotykamy się w sobotę o godz. 10:00 w sali 2B. Prosimy o zabranie naładowanego aparatu lub smartfona. Udział w zajęciach jest bezpłatny.\n\nDo zobaczenia,\nMiejski Dom Kultury",
    receivedAt: "Wtorek, 13:40",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Spójny, spokojny ton",
        explanation: "Wiadomość przekazuje praktyczne szczegóły wydarzenia bez ponaglania i straszenia.",
      },
      {
        title: "Brak nieoczekiwanych załączników",
        explanation: "Nadawca nie wymaga otwierania podejrzanych plików ani potwierdzania karty.",
      },
    ],
    tips: [
      "Nawet przy bezpiecznie wyglądającym zaproszeniu sprawdź, czy rzeczywiście zapisywałeś się na to wydarzenie.",
    ],
    category: "usługi publiczne",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Poczta Krajowa — e-Awizo",
    senderEmail: "awizo@poczta-krajowa.example.invalid",
    senderExplanation:
      "Neutralne zawiadomienie z właściwej domeny operatora pocztowego, które informuje o odbiorze listu w placówce bez linków płatniczych.",
    recipient: "adresat@example.invalid",
    subject: "List polecony nr RR84920144PL czeka w placówce",
    body: "Dzień dobry,\n\nInformujemy, że przesyłka polecona nr RR84920144PL jest gotowa do odbioru osobistego w Urzędzie Pocztowym nr 14 (ul. Lipowa 8) przez najbliższe 14 dni.\n\nDo odbioru wystarczy okazać dokument tożsamości. Nie pobieramy żadnych opłat przez e-mail ani SMS.\n\nPozdrawiamy,\nPoczta Krajowa",
    receivedAt: "Dzisiaj, 08:25",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak linku do płatności lub formularza",
        explanation: "Wiadomość informuje wyłącznie o odbiorze osobistym w konkretnej placówce i nie wymaga podawania żadnych danych.",
      },
      {
        title: "Standardowy 14-dniowy termin",
        explanation: "Nadawca nie wywiera sztucznej presji czasu ani nie straszy natychmiastowym zwrotem przesyłki.",
      },
    ],
    tips: [
      "Prawdziwe e-awizo nie wymaga dopłat kartą płatniczą ani logowania do banku.",
    ],
    category: "dostawa",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Szkoła Językowa Lingua — sekretariat",
    senderEmail: "sekretariat@lingua-szkola.example.invalid",
    senderExplanation:
      "Adres nadawcy i link do harmonogramu zajęć należą do tej samej domeny szkoły językowej, a treść ma charakter organizacyjny.",
    recipient: "kursant@example.invalid",
    subject: "Zmiana sali na środowe zajęcia angielskiego (grupa B1)",
    body: "Cześć,\n\nW najbliższą środę zajęcia grupy B1 (godz. 18:00) odbędą się wyjątkowo w sali 204 na drugim piętrze zamiast w sali 108.\n\nAktualny rozkład sal znajdziesz również w planie zajęć na stronie naszej szkoły. Na tę wiadomość nie trzeba odpowiadać.\n\nPozdrawiamy,\nSekretariat Lingua",
    receivedAt: "Wczoraj, 17:10",
    links: [
      {
        label: "Zobacz plan zajęć i sal",
        url: "https://lingua-szkola.example.invalid/plan-zajec",
        httpsNote: "Link prowadzi do tej samej domeny co adres nadawcy i nie zawiera formularza logowania.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Spójna domena nadawcy i linku",
        explanation: "Zarówno adres sekretariatu, jak i link do planu sal korzystają z domeny lingua-szkola.example.invalid.",
      },
      {
        title: "Brak żądania danych lub wpłat",
        explanation: "Wiadomość przekazuje jedynie informację organizacyjną o zmianie sali.",
      },
    ],
    tips: [
      "Zawsze sprawdzaj, czy domena w linku pokrywa się z domeną instytucji, od której spodziewasz się wiadomości.",
    ],
    category: "edukacja",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Kino Miejskie — bilety",
    senderEmail: "bilety@kinomiejskie.example.invalid",
    senderExplanation:
      "Standardowe potwierdzenie zakupu biletów z właściwej domeny kina oraz czystym załącznikiem PDF bez próśb o dodatkowe płatności.",
    recipient: "widz@example.invalid",
    subject: "Twoje bilety na seans „Nocne niebo” — piątek, 19:30",
    body: "Dzień dobry,\n\nDziękujemy za zakup 2 biletów na seans „Nocne niebo” (piątek, godz. 19:30, sala nr 3, rząd F, miejsca 7–8).\n\nBilety z kodem QR załączamy w pliku PDF. Wystarczy okazać je na ekranie telefonu przy wejściu na salę.\n\nMiłego seansu,\nKino Miejskie",
    receivedAt: "Dzisiaj, 13:15",
    links: [],
    attachments: [
      {
        displayName: "Bilety_Kino_9921.pdf",
        realName: "Bilety_Kino_9921.pdf",
        size: "84 KB",
        explanation: "Zwykły dokument PDF ze zgodną nazwą wyświetlaną i rzeczywistą.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Konkretne szczegóły seansu bez dopłat",
        explanation: "Wiadomość podaje salę, rząd i miejsca oraz nie wymaga klikania w linki płatnicze.",
      },
      {
        title: "Czysty załącznik PDF",
        explanation: "Plik ma pojedyncze rozszerzenie .pdf i typowy rozmiar biletu elektronicznego.",
      },
    ],
    tips: [
      "Przy biletach w załączniku zawsze upewnij się, że rzeczywista nazwa pliku kończy się na .pdf.",
    ],
    category: "kultura i rozrywka",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Klub Fitness Forma — recepcja",
    senderEmail: "recepcja@klubforma.example.invalid",
    senderExplanation:
      "Rutynowa informacja organizacyjna ze spójnej domeny klubu fitness, bez linków do formularzy i bez żądania danych.",
    recipient: "klubowicz@example.invalid",
    subject: "Zmiana godziny jutrzejszych zajęć jogi",
    body: "Cześć,\n\nInformujemy, że jutrzejsze poranne zajęcia jogi (08:00) zostały przeniesione na godzinę 18:30 w tej samej sali.\n\nJeśli nowa pora Ci nie odpowiada, możesz bezpłatnie wypisać się z listy w aplikacji klubu lub w recepcji.\n\nPozdrawiamy,\nKlub Fitness Forma",
    receivedAt: "Wczoraj, 18:45",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Neutralna wiadomość organizacyjna",
        explanation: "Nadawca informuje o zmianie grafiku bez pośpiechu, gróźb ani próśb o dane płatnicze.",
      },
      {
        title: "Odesłanie do znanej aplikacji lub recepcji",
        explanation: "Brak podejrzanych linków do logowania w treści wiadomości.",
      },
    ],
    tips: [
      "Zmiany w rezerwacjach zawsze najlepiej potwierdzać bezpośrednio w oficjalnej aplikacji usługi.",
    ],
    category: "usługi lokalne",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "AutoSerwis Centrum — obsługa",
    senderEmail: "serwis@autoserwis-centrum.example.invalid",
    senderExplanation:
      "Spokojna wiadomość o zakończeniu przeglądu ze spójnej domeny warsztatu, bez linków do przedpłat online.",
    recipient: "klient@example.invalid",
    subject: "Samochód gotowy do odbioru po przeglądzie okresowym",
    body: "Dzień dobry,\n\nInformujemy, że przegląd okresowy oraz wymiana filtrów zostały zakończone. Samochód czeka na odbiór dzisiaj do godz. 18:00 lub jutro od 08:00.\n\nRozliczenie nastąpi na miejscu przy odbiorze kluczyków. W razie pytań prosimy o telefon pod numer serwisu z protokołu przyjęcia.\n\nAutoSerwis Centrum",
    receivedAt: "Dzisiaj, 14:20",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak prośby o przelew przez link",
        explanation: "Warsztat zaprasza do rozliczenia na miejscu i nie podsuwa formularza płatności online.",
      },
      {
        title: "Spójny kontekst i spokojny ton",
        explanation: "Wiadomość nie wywiera presji czasu ani nie prosi o dane osobowe.",
      },
    ],
    tips: [
      "W przypadku usług lokalnych zawsze weryfikuj ewentualne prośby o przedpłatę znanym numerem telefonu.",
    ],
    category: "usługi lokalne",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Szkoła Podstawowa nr 12 — sekretariat",
    senderEmail: "sekretariat@sp12-miasto.example.invalid",
    senderExplanation:
      "Standardowe zaproszenie na zebranie z rodzicami bez załączników, linków logowania ani próśb o wpłaty.",
    recipient: "rodzic@example.invalid",
    subject: "Zaproszenie na zebranie z rodzicami — czwartek, 17:30",
    body: "Dzień dobry,\n\nZapraszamy na okresowe zebranie z wychowawcą klasy 4B w najbliższy czwartek o godz. 17:30 w sali nr 15.\n\nOmówimy postępy uczniów oraz plan wycieczki wiosennej. Informacja została zamieszczona również w dzienniku elektronicznym.\n\nPozdrawiamy,\nSekretariat SP nr 12",
    receivedAt: "Poniedziałek, 12:15",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Odesłanie do dziennika elektronicznego bez linku",
        explanation: "Szkoła nie podsuwa fałszywego formularza logowania do e-dziennika.",
      },
      {
        title: "Brak presji i żądania danych",
        explanation: "Wiadomość zawiera wyłącznie datę, godzinę i numer sali.",
      },
    ],
    tips: [
      "Do dziennika elektronicznego loguj się zawsze przez ręcznie wpisany adres lub zapisaną zakładkę.",
    ],
    category: "edukacja",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Palarnia Kawy — godziny otwarcia",
    senderEmail: "kontakt@palarnia-kawy.example.invalid",
    senderExplanation:
      "Zwykły komunikat informacyjny z domeny lokalu bez żadnych linków, załączników czy próśb o dane.",
    recipient: "klient@example.invalid",
    subject: "Świąteczne godziny otwarcia naszej kawiarni",
    body: "Dzień dobry,\n\nInformujemy, że w najbliższą sobotę nasza kawiarnia przy ul. Długiej 12 będzie otwarta krócej — w godzinach 09:00–15:00.\n\nOd poniedziałku wracamy do stałych godzin pracy. Zapraszamy na świeżo paloną kawę!\n\nZespół Palarni Kawy",
    receivedAt: "Czwartek, 11:00",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Czysto informacyjna treść",
        explanation: "Brak jakichkolwiek wezwań do działania, logowania lub płatności.",
      },
      {
        title: "Brak linków i załączników",
        explanation: "Wiadomość nie próbuje przekierować odbiorcy na żadną stronę.",
      },
    ],
    tips: [
      "Proste komunikaty informacyjne bez linków i żądań danych z reguły nie stanowią zagrożenia.",
    ],
    category: "usługi lokalne",
    difficulty: "beginner",
    active: true,
  },

  // =========================================================================
  // BEGINNER — SUSPICIOUS (7)
  // =========================================================================
  {
    senderName: "Paczkomat — dopłata",
    senderEmail: "dostawa@oplata-paczki.example.invalid",
    senderExplanation:
      "Domena nadawcy jest przypadkowa i nie należy do żadnego znanego przewoźnika, a wiadomość wymusza szybką mikro-dopłatę.",
    recipient: "odbiorca@example.invalid",
    subject: "Paczka wstrzymana — dopłać 1,49 zł",
    body: "Twoja przesyłka została wstrzymana z powodu błędnej wagi.\n\nDopłać 1,49 zł w ciągu 30 minut, aby uniknąć natychmiastowego zwrotu do nadawcy. Nie odpowiadaj na tę wiadomość.",
    receivedAt: "Dzisiaj, 07:42",
    links: [
      {
        label: "Ureguluj dopłatę 1,49 zł",
        url: "http://oplata-paczki.example.invalid/platnosc/149",
        httpsNote: "Link korzysta z nieszyfrowanego HTTP i obcej domeny niepowiązanej z przewoźnikiem.",
        isSuspicious: true,
        suspiciousDomainPart: "oplata-paczki.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Niewielka kwota i presja czasu",
        explanation: "Kwota 1,49 zł i 30-minutowe ultimatum mają uśpić czujność i skłonić do wpisania danych karty.",
      },
      {
        title: "Niepasująca domena i brak HTTPS",
        explanation: "Adres http://oplata-paczki.example.invalid nie wskazuje na oficjalnego operatora.",
      },
    ],
    tips: [
      "Przewoźnicy nie żądają mikro-dopłat przez przypadkowe linki z e-maila.",
      "Sprawdź status paczki w oficjalnej aplikacji lub wpisując adres strony samodzielnie.",
    ],
    category: "dostawa",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Urząd Skarbowy — zwrot",
    senderEmail: "zwrot@podatki-refund.example.invalid",
    senderExplanation:
      "Adres podszywa się pod urząd skarbowy, używając nieoficjalnej domeny z angielskim słowem „refund”.",
    recipient: "podatnik@example.invalid",
    subject: "Masz nieodebrany zwrot podatku 1 840 zł",
    body: "Szanowny Podatniku,\n\nW wyniku korekty rozliczenia przysługuje Ci zwrot w wysokości 1 840 zł.\n\nWypełnij formularz w ciągu 2 godzin, podając numer karty płatniczej oraz kod SMS z banku. Po upływie terminu środki przepadną.",
    receivedAt: "Dzisiaj, 06:51",
    links: [
      {
        label: "Odbierz zwrot podatku",
        url: "https://podatki-refund.example.invalid/formularz",
        httpsNote: "Obecność HTTPS nie potwierdza, że strona należy do administracji skarbowej.",
        isSuspicious: true,
        suspiciousDomainPart: "podatki-refund.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Żądanie numeru karty i kodu SMS",
        explanation: "Urząd skarbowy nie wypłaca zwrotu na kartę płatniczą i nigdy nie prosi o kod SMS.",
      },
      {
        title: "Nierealny, dwugodzinny termin",
        explanation: "Straszenie przepadkiem pieniędzy po 2 godzinach to klasyczna technika presji.",
      },
    ],
    tips: [
      "Rozliczenia podatkowe sprawdzaj wyłącznie po samodzielnym zalogowaniu się w oficjalnym serwisie rządowym.",
    ],
    category: "urzędy",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Konkurs — Nagroda Główna",
    senderEmail: "wygrana@super-bon-2026.example.invalid",
    senderExplanation:
      "Nieznana domena konkursowa obiecuje wysoką wygraną w losowaniu, w którym odbiorca nie brał udziału.",
    recipient: "klient@example.invalid",
    subject: "GRATULACJE! Wygrałeś bon 2 000 zł — odbierz dziś",
    body: "Gratulujemy!\n\nTwój adres e-mail został wylosowany jako zwycięzca bonu zakupowego o wartości 2 000 zł.\n\nAby odebrać nagrodę, potwierdź dane osobowe i opłać symboliczną przesyłkę kurierską 4,99 zł przed północą.",
    receivedAt: "Dzisiaj, 08:19",
    links: [
      {
        label: "Odbierz bon 2 000 zł",
        url: "https://super-bon-2026.example.invalid/odbior",
        httpsNote: "Podejrzana domena promocyjna utworzona wyłącznie pod rzekomą wygraną.",
        isSuspicious: true,
        suspiciousDomainPart: "super-bon-2026.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Zbyt dobra oferta bez udziału w konkursie",
        explanation: "Niespodziewana wysoka nagroda ma wywołać ekscytację i ograniczyć krytyczne myślenie.",
      },
      {
        title: "Opłata za odbiór nagrody",
        explanation: "Prośba o niewielką opłatę kartą służy zwykle do wyłudzenia danych płatniczych lub aktywacji ukrytej subskrypcji.",
      },
    ],
    tips: [
      "Nie klikaj linków obiecujących niespodziewane wygrane ani nie podawaj karty, by odebrać rzekomą nagrodę.",
    ],
    category: "zakupy",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "StreamFlix — rozliczenia",
    senderEmail: "platnosci@streamflix-odnowienie.example.invalid",
    senderExplanation:
      "Nadawca używa obcej domeny z dopiskiem „-odnowienie” zamiast oficjalnej domeny serwisu.",
    recipient: "uzytkownik@example.invalid",
    subject: "Ostatnie ostrzeżenie: Twoja subskrypcja zostanie usunięta",
    body: "Nie udało się pobrać opłaty za kolejny miesiąc.\n\nJeśli nie zaktualizujesz danych karty płatniczej w ciągu 4 godzin, Twoje konto oraz cała historia oglądania zostaną trwale usunięte.",
    receivedAt: "Dzisiaj, 10:04",
    links: [
      {
        label: "Zaktualizuj kartę płatniczą",
        url: "https://streamflix-odnowienie.example.invalid/karta",
        httpsNote: "Domena zawiera nazwę serwisu jako przedrostek, ale nie należy do oficjalnego dostawcy.",
        isSuspicious: true,
        suspiciousDomainPart: "streamflix-odnowienie.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Groźba trwałego usunięcia konta",
        explanation: "Legalne serwisy po nieudanej płatności jedynie wstrzymują plan, a nie usuwają konta w 4 godziny.",
      },
      {
        title: "Podszywanie się w domenie",
        explanation: "Domena streamflix-odnowienie.example.invalid nie jest oficjalnym adresem platformy.",
      },
    ],
    tips: [
      "Stan subskrypcji sprawdzaj po zalogowaniu się bezpośrednio w aplikacji lub przez zakładkę w przeglądarce.",
    ],
    category: "subskrypcje",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Bank — pilna blokada",
    senderEmail: "alert@bank-blokada-konta.example.invalid",
    senderExplanation:
      "Adres nadawcy ma alarmistyczną, niefirmową domenę i nie pasuje do żadnego oficjalnego banku.",
    recipient: "klient@example.invalid",
    subject: "PILNE: Twoje konto zostało zablokowane",
    body: "Szanowny Kliencie,\n\nZe względów bezpieczeństwa Twój dostęp do bankowości internetowej został zablokowany.\n\nZaloguj się natychmiast przez poniższy link i wpisz login, hasło oraz PIN, aby odblokować środki.",
    receivedAt: "Dzisiaj, 07:15",
    links: [
      {
        label: "Odblokuj konto teraz",
        url: "http://bank-blokada-konta.example.invalid/login",
        httpsNote: "Nieszyfrowany adres HTTP w podejrzanej domenie niezwiązanej z bankiem.",
        isSuspicious: true,
        suspiciousDomainPart: "bank-blokada-konta.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Prośba o login, hasło i PIN",
        explanation: "Bank nigdy nie prosi o podawanie kompletu danych dostępowych przez link z e-maila.",
      },
      {
        title: "Alarmistyczny ton i brak personalizacji",
        explanation: "Ogólny zwrot „Szanowny Kliencie” w połączeniu z pilną blokadą to częsty schemat phishingu.",
      },
    ],
    tips: [
      "W przypadku komunikatu o blokadzie konta zamknij wiadomość i zadzwoń na infolinię z odwrotu karty.",
    ],
    category: "bankowość",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Aplikacja Zdrowie — e-Recepta",
    senderEmail: "erecepta@zdrowie-kod-sms.example.invalid",
    senderExplanation:
      "Nieoficjalna domena podszywająca się pod system ochrony zdrowia, która żąda numeru PESEL i logowania przez nieszyfrowany link HTTP.",
    recipient: "pacjent@example.invalid",
    subject: "Twoja e-Recepta wygasa dziś o 20:00 — pobierz kod",
    body: "Szanowny Pacjencie,\n\nW systemie oczekuje Twoja pilna e-Recepta, która zostanie anulowana dzisiaj o godzinie 20:00.\n\nAby odblokować 4-cyfrowy kod odbioru w aptece, wejdź w poniższy link i potwierdź swój numer PESEL oraz dane logowania do bankowości.",
    receivedAt: "Dzisiaj, 09:05",
    links: [
      {
        label: "Odbierz kod e-Recepty",
        url: "http://zdrowie-kod-sms.example.invalid/recepta/kod",
        httpsNote: "Nieszyfrowany link HTTP w obcej domenie niezwiązanej z oficjalnym serwisem pacjenta.",
        isSuspicious: true,
        suspiciousDomainPart: "zdrowie-kod-sms.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Żądanie PESEL i logowania do banku przez link",
        explanation: "Kod e-Recepty nie wymaga wpisywania danych bankowych na zewnętrznych stronach z e-maila.",
      },
      {
        title: "Brak HTTPS i nieoficjalna domena",
        explanation: "Adres http://zdrowie-kod-sms.example.invalid nie należy do oficjalnego portalu zdrowia.",
      },
    ],
    tips: [
      "Recepty sprawdzaj wyłącznie po samodzielnym zalogowaniu się w oficjalnej aplikacji lub serwisie pacjenta.",
    ],
    category: "zdrowie",
    difficulty: "beginner",
    active: true,
  },
  {
    senderName: "Operator GSM — zwrot nadpłaty",
    senderEmail: "zwrot@nadplata-gsm-2026.example.invalid",
    senderExplanation:
      "Przypadkowa domena z rokiem w nazwie podszywa się pod operatora komórkowego i wymusza podanie danych karty w krótkim czasie.",
    recipient: "abonent@example.invalid",
    subject: "Nadpłata na rachunku 87,50 zł — odbierz zwrot na kartę",
    body: "Dzień dobry,\n\nW ostatnim okresie rozliczeniowym pobraliśmy podwójną opłatę za Twój abonament telefoniczny (nadpłata 87,50 zł).\n\nWypełnij formularz zwrotu w ciągu 3 godzin i podaj dane karty płatniczej, aby otrzymać natychmiastowy przelew zwrotny.",
    receivedAt: "Dzisiaj, 11:40",
    links: [
      {
        label: "Odbierz zwrot 87,50 zł",
        url: "https://nadplata-gsm-2026.example.invalid/zwrot-karta",
        httpsNote: "Obca domena stworzona pod kampanię wyłudzania danych kart płatniczych.",
        isSuspicious: true,
        suspiciousDomainPart: "nadplata-gsm-2026.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Prośba o kartę płatniczą do odbioru nadpłaty",
        explanation: "Operatorzy rozliczają nadpłaty automatycznie na poczet kolejnej faktury i nie wymagają podawania karty przez link.",
      },
      {
        title: "Sztuczny 3-godzinny limit czasu",
        explanation: "Krótki termin ma zmusić odbiorcę do działania bez sprawdzenia salda w oficjalnej aplikacji.",
      },
    ],
    tips: [
      "Stan rozliczeń z operatorem sprawdzaj bezpośrednio w oficjalnej aplikacji abonenckiej.",
    ],
    category: "energetyka i rachunki",
    difficulty: "beginner",
    active: true,
  },

  // =========================================================================
  // INTERMEDIATE — SAFE (13)
  // =========================================================================
  {
    senderName: "Sklep Nordik — potwierdzenie",
    senderEmail: "zamowienia@sklepnordik.example.invalid",
    senderExplanation:
      "Adres nadawcy odpowiada sklepowi, a wiadomość nie wymaga klikania w linki ani dopłat.",
    recipient: "klient@example.invalid",
    subject: "Potwierdzenie zamówienia nr 4821",
    body: "Dzień dobry,\n\nDziękujemy za złożenie zamówienia nr 4821. Płatność została zaksięgowana, a paczka trafi do przygotowania w ciągu 24 godzin.\n\nSzczegóły zamówienia i fakturę znajdziesz w panelu klienta po samodzielnym zalogowaniu się na stronie sklepu.\n\nZespół Sklep Nordik",
    receivedAt: "Poniedziałek, 11:26",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak nieoczekiwanej dopłaty",
        explanation: "Wiadomość potwierdza już opłacone zamówienie i nie prosi o ponowne wpisywanie danych karty.",
      },
      {
        title: "Odesłanie do samodzielnego logowania",
        explanation: "Nadawca zachęca do otwarcia strony sklepu samodzielnie zamiast podsuwać formularz logowania.",
      },
    ],
    tips: [
      "Jeśli otrzymasz potwierdzenie zakupu, którego nie pamiętasz, sprawdź historię na koncie sklepu i w banku.",
    ],
    category: "zakupy",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Energia Miejska — e-Faktura",
    senderEmail: "efaktura@energiamiejska.example.invalid",
    senderExplanation:
      "Regularne powiadomienie z właściwej domeny dostawcy z czystym plikiem PDF i normalnym terminem płatności.",
    recipient: "odbiorca@example.invalid",
    subject: "Nowa e-Faktura za prąd nr FV/2026/11/8834",
    body: "Dzień dobry,\n\nWystawiliśmy rozliczenie za energię elektryczną za okres listopadowy. Kwota do zapłaty wynosi 214,60 zł, a termin płatności upływa za 14 dni.\n\nDokument PDF załączamy do wiadomości. Płatności możesz dokonać w swoim banku na dotychczasowy numer rachunku rozliczeniowego.\n\nEnergia Miejska S.A.",
    receivedAt: "Wczoraj, 09:48",
    links: [],
    attachments: [
      {
        displayName: "Faktura_FV_2026_11_8834.pdf",
        realName: "Faktura_FV_2026_11_8834.pdf",
        size: "142 KB",
        explanation: "Standardowy plik PDF ze zgodną nazwą wyświetlaną i rzeczywistą, bez podwójnego rozszerzenia.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Standardowy 14-dniowy termin",
        explanation: "Brak groźby natychmiastowego odcięcia prądu ani linków do szybkich płatności.",
      },
      {
        title: "Zgodna nazwa załącznika",
        explanation: "Rzeczywista nazwa pliku kończy się na .pdf i odpowiada nazwie widocznej w wiadomości.",
      },
    ],
    tips: [
      "Przed przelewem zawsze porównaj numer rachunku z poprzednimi opłaconymi fakturami.",
    ],
    category: "energetyka i rachunki",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Bank Wspólny — informacje",
    senderEmail: "informacje@bankwspolny.example.invalid",
    senderExplanation:
      "Komunikat edukacyjny z właściwej domeny banku, który nie zawiera żadnych linków do logowania.",
    recipient: "klient@example.invalid",
    subject: "Planowana przerwa techniczna w nocy z soboty na niedzielę",
    body: "Dzień dobry,\n\nInformujemy, że w nocy z soboty na niedzielę w godzinach 01:00–04:00 przeprowadzimy planowane prace serwisowe.\n\nW tym czasie bankowość internetowa oraz aplikacja mobilna będą chwilowo niedostępne. Płatności kartą w sklepach stacjonarnych będą działać bez zakłóceń. Wiadomość ma charakter wyłącznie informacyjny.\n\nBank Wspólny",
    receivedAt: "Wczoraj, 18:12",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Charakter czysto informacyjny",
        explanation: "Bank nie wymaga żadnego działania, logowania ani potwierdzania tożsamości.",
      },
      {
        title: "Spójny adres nadawcy",
        explanation: "Wiadomość pochodzi ze zwykłej domeny banku bez alarmistycznych dopisków.",
      },
    ],
    tips: [
      "Prawdziwe komunikaty serwisowe banków nie zawierają formularzy logowania ani próśb o weryfikację danych.",
    ],
    category: "bankowość",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Koleje Krajowe — bilety",
    senderEmail: "bilety@kolejekrajowe.example.invalid",
    senderExplanation:
      "Potwierdzenie zakupu biletu z właściwej domeny przewoźnika z bezpiecznym załącznikiem PDF.",
    recipient: "pasazer@example.invalid",
    subject: "Twój bilet elektroniczny: Warszawa Centralna → Kraków Główny",
    body: "Dzień dobry,\n\nDziękujemy za zakup biletu na połączenie IC 1315 (odjazd w piątek o 08:25, wagon 4, miejsce 52).\n\nBilet w formacie PDF znajduje się w załączniku. Podczas kontroli wystarczy okazać kod QR na ekranie telefonu wraz z dokumentem tożsamości.\n\nŻyczymy udanej podróży,\nKoleje Krajowe",
    receivedAt: "Wczoraj, 12:04",
    links: [],
    attachments: [
      {
        displayName: "Bilet_IC1315.pdf",
        realName: "Bilet_IC1315.pdf",
        size: "96 KB",
        explanation: "Bezpieczny dokument PDF z pojedynczym rozszerzeniem zgodnym z nazwą.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Konkretne dane podróży",
        explanation: "Wiadomość zawiera numer pociągu, wagon i miejsce bez próby wyłudzenia dopłaty.",
      },
      {
        title: "Czysty załącznik PDF",
        explanation: "Plik ma pojedyncze rozszerzenie .pdf i typowy rozmiar biletu elektronicznego.",
      },
    ],
    tips: [
      "Nawet przy oczekiwanym bilecie sprawdź, czy załącznik nie ma ukrytego rozszerzenia (np. .exe lub .html).",
    ],
    category: "podróże",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Dział IT — Firma",
    senderEmail: "it-serwis@firma.example.invalid",
    senderExplanation:
      "Zapowiedź aktualizacji z firmowego adresu IT bez prośby o hasło i bez podejrzanych załączników.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Aktualizacja systemu pocztowego w piątek po 19:00",
    body: "Cześć,\n\nW piątek między 19:00 a 19:30 zainstalujemy poprawki bezpieczeństwa na serwerze pocztowym. Może wystąpić kilkuminutowa przerwa w odbieraniu wiadomości.\n\nNie musisz niczego instalować ani ponownie wpisywać hasła. W razie pytań skontaktuj się z nami przez wewnętrzny portal zgłoszeń.\n\nZespół IT",
    receivedAt: "Dzisiaj, 10:40",
    links: [
      {
        label: "Portal zgłoszeń IT",
        url: "https://pomoc.firma.example.invalid/zgloszenia",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny w tej samej domenie firmowej.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Wyraźny brak prośby o hasło",
        explanation: "Zespół IT wprost informuje, że nie trzeba podawać danych logowania ani instalować plików.",
      },
      {
        title: "Zgodna domena nadawcy i portalu",
        explanation: "Adres pomoc.firma.example.invalid jest spójny z firmową domeną nadawcy.",
      },
    ],
    tips: [
      "Prawdziwy dział IT nigdy nie potrzebuje Twojego hasła, by przeprowadzić aktualizację serwera.",
    ],
    category: "praca",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Księgarnia Czytelnia — zamówienia",
    senderEmail: "sklep@ksiegarnia-czytelnia.example.invalid",
    senderExplanation:
      "Spójna domena księgarni w adresie nadawcy i linku do biblioteki użytkownika oraz czysty dokument PDF z potwierdzeniem zakupu.",
    recipient: "klient@example.invalid",
    subject: "Twój e-book jest gotowy do pobrania (zamówienie #CZ-7731)",
    body: "Dzień dobry,\n\nDziękujemy za zakup e-booka „Praktyczna higiena cyfrowa”. Plik w formacie EPUB i MOBI jest już dostępny na Twojej półce po zalogowaniu na konto w księgarni.\n\nW załączniku przesyłamy elektroniczne potwierdzenie zakupu w formacie PDF.\n\nZespół Księgarni Czytelnia",
    receivedAt: "Wczoraj, 19:20",
    links: [
      {
        label: "Przejdź do swojej półki e-booków",
        url: "https://ksiegarnia-czytelnia.example.invalid/konto/polka",
        httpsNote: "Link korzysta z tej samej domeny co adres nadawcy.",
        isSuspicious: false,
      },
    ],
    attachments: [
      {
        displayName: "Potwierdzenie_CZ_7731.pdf",
        realName: "Potwierdzenie_CZ_7731.pdf",
        size: "78 KB",
        explanation: "Standardowy plik PDF ze zgodną nazwą wyświetlaną i rzeczywistą.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Zgodna domena sklepu w e-mailu i linku",
        explanation: "Zarówno adres nadawcy, jak i link kierują do ksiegarnia-czytelnia.example.invalid.",
      },
      {
        title: "Czysty załącznik PDF bez presji",
        explanation: "Załącznik ma pojedyncze rozszerzenie .pdf, a treść nie wymusza dopłat ani podawania karty.",
      },
    ],
    tips: [
      "Jeśli nie pamiętasz takiego zakupu, wejdź na stronę sklepu ręcznie z zakładek i sprawdź historię zamówień.",
    ],
    category: "zakupy",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Wspólnota Mieszkaniowa Słoneczna",
    senderEmail: "zarzad@wspolnota-sloneczna.example.invalid",
    senderExplanation:
      "Spójny adres zarządu wspólnoty, brak linków zewnętrznych i czytelny dokument PDF z porządkiem rocznego zebrania.",
    recipient: "wlasciciel@example.invalid",
    subject: "Zawiadomienie o rocznym zebraniu wspólnoty — 28 stycznia",
    body: "Dzień dobry,\n\nZapraszamy właścicieli lokali na roczne zebranie sprawozdawcze Wspólnoty Mieszkaniowej Słoneczna, które odbędzie się 28 stycznia o godz. 18:00 w świetlicy osiedlowej.\n\nPorządek obrad oraz projekt planu gospodarczego zamieszczamy w załączonym pliku PDF. Indywidualne rachunki czynszowe pozostają bez zmian.\n\nZarząd Wspólnoty",
    receivedAt: "Poniedziałek, 16:05",
    links: [],
    attachments: [
      {
        displayName: "Porzadek_obrad_2027.pdf",
        realName: "Porzadek_obrad_2027.pdf",
        size: "164 KB",
        explanation: "Zwykły plik PDF o typowym rozmiarze i pojedynczym rozszerzeniu.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak nagłej zmiany rachunku czynszowego",
        explanation: "Wiadomość wyraźnie podkreśla, że numery rachunków nie uległy zmianie i nie wymaga pilnych przelewów.",
      },
      {
        title: "Bezpieczny załącznik i brak podejrzanych linków",
        explanation: "Załącznik to standardowy plik PDF, a w treści nie ma odnośników do formularzy.",
      },
    ],
    tips: [
      "Przed otwarciem załączników od administracji zawsze upewnij się, że plik ma pojedyncze rozszerzenie .pdf.",
    ],
    category: "usługi publiczne",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Apteka Rodzinna — rezerwacje",
    senderEmail: "zamowienia@apteka-rodzinna.example.invalid",
    senderExplanation:
      "Spójna domena apteki i standardowe potwierdzenie rezerwacji z płatnością dopiero przy odbiorze osobistym.",
    recipient: "klient@example.invalid",
    subject: "Rezerwacja nr AP-3109 jest gotowa do odbioru w aptece",
    body: "Dzień dobry,\n\nTwoje zamówienie nr AP-3109 czeka na odbiór w Aptece Rodzinnej (ul. Krótka 4) przez najbliższe 3 dni robocze.\n\nPłatność odbywa się wyłącznie na miejscu przy okienku. Nie wymagamy wcześniejszego podawania danych karty ani numeru PESEL w sieci.\n\nPozdrawiamy,\nApteka Rodzinna",
    receivedAt: "Dzisiaj, 10:12",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Płatność wyłącznie na miejscu",
        explanation: "Wiadomość nie kieruje do żadnego formularza płatności ani nie prosi o dane wrażliwe.",
      },
      {
        title: "Spójny nadawca i spokojny ton",
        explanation: "Adres pasuje do nazwy apteki, a termin odbioru jest standardowy.",
      },
    ],
    tips: [
      "Jeśli otrzymasz potwierdzenie rezerwacji, której nie składałeś, po prostu ją zignoruj lub zadzwoń do placówki.",
    ],
    category: "zdrowie",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Światłowód Dom — e-Faktura",
    senderEmail: "rozliczenia@swiatlowod-dom.example.invalid",
    senderExplanation:
      "Regularne rozliczenie z właściwej domeny operatora, 14-dniowy termin płatności na stały rachunek i bezpieczny załącznik PDF.",
    recipient: "abonent@example.invalid",
    subject: "E-Faktura za internet nr NET/2026/12/4401",
    body: "Dzień dobry,\n\nWystawiliśmy miesięczną fakturę za usługę internetu światłowodowego na kwotę 79,00 zł. Termin płatności upływa za 14 dni.\n\nDokument PDF znajduje się w załączniku. Przelew możesz wykonać na dotychczasowy indywidualny numer rachunku lub sprawdzić saldo po samodzielnym zalogowaniu w panelu klienta.\n\nŚwiatłowód Dom Sp. z o.o.",
    receivedAt: "Wczoraj, 08:50",
    links: [],
    attachments: [
      {
        displayName: "Faktura_NET_2026_12_4401.pdf",
        realName: "Faktura_NET_2026_12_4401.pdf",
        size: "118 KB",
        explanation: "Poprawny dokument PDF ze zgodną nazwą wyświetlaną i rzeczywistą.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak groźby odłączenia usługi",
        explanation: "Wiadomość podaje normalny 14-dniowy termin i nie zawiera linków do szybkiej płatności.",
      },
      {
        title: "Czysty załącznik PDF",
        explanation: "Nazwa rzeczywista nie ukrywa pliku wykonywalnego ani archiwum.",
      },
    ],
    tips: [
      "Przed opłaceniem nowej faktury zawsze sprawdź, czy numer rachunku zgadza się z poprzednim miesiącem.",
    ],
    category: "energetyka i rachunki",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Urząd Miasta — sprawy obywatelskie",
    senderEmail: "sprawy-obywatelskie@miasto.gov.example.invalid",
    senderExplanation:
      "Komunikat z urzędowej domeny informujący o odbiorze dokumentu w placówce bez linków do logowania i bez opłat.",
    recipient: "mieszkaniec@example.invalid",
    subject: "Twój nowy dowód osobisty jest gotowy do odbioru",
    body: "Dzień dobry,\n\nInformujemy, że wyrobiony dowód osobisty (wniosek nr DO/2026/19402) jest gotowy do odbioru osobistego w Wydziale Spraw Obywatelskich, pokój 18.\n\nProsimy o zabranie dotychczasowego dokumentu tożsamości. Odbiór dowodu osobistego jest bezpłatny.\n\nUrząd Miasta",
    receivedAt: "Wczoraj, 14:15",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak linków i żądań danych osobowych",
        explanation: "Urząd informuje jedynie o gotowości dokumentu i nie prosi o wpisanie numeru PESEL w sieci.",
      },
      {
        title: "Zgodna domena urzędowa",
        explanation: "Adres nadawcy jest spójny z nazwą instytucji i nie zawiera przypadkowych dopisków.",
      },
    ],
    tips: [
      "Urzędy nie pobierają opłat za odbiór dowodu osobistego przez linki przesyłane e-mailem.",
    ],
    category: "urzędy",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Serwis Rowerowy Koło — biuro",
    senderEmail: "biuro@serwis-kolo.example.invalid",
    senderExplanation:
      "Spójny adres serwisu, konkretny kosztorys w czystym pliku PDF bez linków płatniczych i prośba o potwierdzenie zakresu prac.",
    recipient: "klient@example.invalid",
    subject: "Kosztorys przeglądu roweru — do akceptacji przed naprawą",
    body: "Cześć,\n\nZgodnie z ustaleniami przy oddawaniu roweru przesyłam w załączniku wstępny kosztorys przeglądu napędu i wymiany klocków hamulcowych.\n\nDaj proszę znać w odpowiedzi lub telefonicznie, czy możemy zaczynać prace. Płatność jak zawsze przy odbiorze roweru.\n\nPozdrawiam,\nTomek — Serwis Koło",
    receivedAt: "Wtorek, 15:40",
    links: [],
    attachments: [
      {
        displayName: "Kosztorys_przegladu_2026.pdf",
        realName: "Kosztorys_przegladu_2026.pdf",
        size: "105 KB",
        explanation: "Bezpieczny plik PDF bez makr i bez ukrytego rozszerzenia.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Realistyczny kontekst i brak przedpłaty",
        explanation: "Serwis prosi wyłącznie o akceptację zakresu prac, a rozliczenie odbywa się przy odbiorze.",
      },
      {
        title: "Zgodna nazwa załącznika",
        explanation: "Rzeczywista nazwa pliku odpowiada nazwie wyświetlanej i kończy się na .pdf.",
      },
    ],
    tips: [
      "Zawsze sprawdzaj rzeczywiste rozszerzenie załączonych kosztorysów i ofert przed ich otwarciem.",
    ],
    category: "usługi lokalne",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Platforma EduPlus — kursy",
    senderEmail: "kursy@eduplus-nauka.example.invalid",
    senderExplanation:
      "Powiadomienie ze spójnej domeny platformy edukacyjnej z linkiem prowadzącym do tej samej domeny.",
    recipient: "uczestnik@example.invalid",
    subject: "Zaświadczenie z kursu „Podstawy Excela” jest dostępne",
    body: "Dzień dobry,\n\nGratulujemy ukończenia kursu „Podstawy Excela w pracy biurowej”. Twoje imienne zaświadczenie zostało wygenerowane i czeka w zakładce Moje certyfikaty.\n\nMożesz pobrać je w dowolnym momencie — dostęp do materiałów kursu pozostaje aktywny bezterminowo.\n\nZespół EduPlus",
    receivedAt: "Poniedziałek, 19:05",
    links: [
      {
        label: "Otwórz zakładkę Moje certyfikaty",
        url: "https://eduplus-nauka.example.invalid/konto/certyfikaty",
        httpsNote: "Link prowadzi dokładnie do tej samej domeny co adres nadawcy.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Zgodność domeny nadawcy i linku",
        explanation: "Oba adresy należą do domeny eduplus-nauka.example.invalid bez obcych przekierowań.",
      },
      {
        title: "Brak sztucznego pośpiechu",
        explanation: "Wiadomość podkreśla, że zaświadczenie można pobrać w dowolnym momencie.",
      },
    ],
    tips: [
      "Dla jeszcze większej pewności możesz wejść na platformę kursową bezpośrednio z zakładek w przeglądarce.",
    ],
    category: "edukacja",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Hotel Panorama — recepcja",
    senderEmail: "recepcja@hotel-panorama.example.invalid",
    senderExplanation:
      "Standardowe informacje przed przyjazdem ze spójnej domeny hotelu bez próśb o ponowną weryfikację karty płatniczej.",
    recipient: "gosc@example.invalid",
    subject: "Informacje przed przyjazdem — rezerwacja nr HP-6120",
    body: "Dzień dobry,\n\nCieszymy się na Twój pobyt w Hotelu Panorama w najbliższy weekend (zameldowanie od godz. 15:00, wymeldowanie do 11:00).\n\nParking podziemny jest dostępny dla gości bez wcześniejszej rezerwacji. Nie wymagamy żadnych dodatkowych opłat ani potwierdzania karty przez internet — wszystkie formalności dopełnimy w recepcji.\n\nDo zobaczenia,\nHotel Panorama",
    receivedAt: "Środa, 13:10",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak prośby o ponowną autoryzację karty",
        explanation: "Oszuści często podszywają się pod hotele, żądając pilnego podania danych karty — tutaj wyraźnie wskazano formalności w recepcji.",
      },
      {
        title: "Spójny adres i praktyczne szczegóły",
        explanation: "Wiadomość pochodzi z domeny hotelu i podaje konkretny numer rezerwacji.",
      },
    ],
    tips: [
      "Jeśli hotel poprosi e-mailem o pilne podanie danych karty pod groźbą anulowania pobytu, zadzwoń bezpośrednio na oficjalną recepcję.",
    ],
    category: "podróże",
    difficulty: "intermediate",
    active: true,
  },

  // =========================================================================
  // INTERMEDIATE — SUSPICIOUS (7)
  // =========================================================================
  {
    senderName: "Bank — bezpieczeństwo",
    senderEmail: "alert@bezpieczenstwo-bank.example.invalid",
    senderExplanation:
      "Nadawca używa podobnie brzmiącej, ale nieznanej domeny podszywającej się pod dział bezpieczeństwa banku.",
    recipient: "klient@example.invalid",
    subject: "Dostęp do bankowości zostanie zawieszony",
    body: "Wykryliśmy nietypową aktywność na Twoim rachunku.\n\nPotwierdź dane logowania natychmiast, aby uniknąć zawieszenia dostępu. Po upływie wyznaczonego terminu odblokowanie wymagać będzie wizyty w oddziale.",
    receivedAt: "Dzisiaj, 08:03",
    links: [
      {
        label: "Potwierdź dostęp do konta",
        url: "https://bezpieczenstwo-bank.example.invalid/logowanie",
        httpsNote: "Kłódka HTTPS nie potwierdza, że strona należy do prawdziwego banku.",
        isSuspicious: true,
        suspiciousDomainPart: "bezpieczenstwo-bank.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Wymuszenie logowania przez link",
        explanation: "Wiadomość próbuje przekierować użytkownika na fałszywą stronę logowania.",
      },
      {
        title: "Groźba zawieszenia konta",
        explanation: "Straszenie utratą dostępu ma wywołać pośpiech i skłonić do pominięcia weryfikacji adresu.",
      },
    ],
    tips: [
      "Nie loguj się do banku przez link z e-maila. Zawsze wpisuj adres ręcznie lub używaj aplikacji mobilnej.",
    ],
    category: "bankowość",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Zakład Energetyczny — windykacja",
    senderEmail: "rozliczenia@energia-odciecie.example.invalid",
    senderExplanation:
      "Domena „energia-odciecie” nie należy do żadnego zakładu energetycznego i została dobrana, by wywołać strach.",
    recipient: "odbiorca@example.invalid",
    subject: "Ostateczne wezwanie: wyłączenie prądu dziś o 18:00",
    body: "Informujemy o nieopłaconej niedopłacie w wysokości 18,40 zł na Twoim liczniku.\n\nJeżeli zaległość nie zostanie uregulowana przez szybki przelew przed godziną 18:00, nastąpi automatyczne odłączenie zasilania.",
    receivedAt: "Dzisiaj, 11:50",
    links: [
      {
        label: "Zapłać zaległość 18,40 zł",
        url: "https://energia-odciecie.example.invalid/szybka-platnosc",
        httpsNote: "Podejrzana domena niezwiązana z dostawcą energii.",
        isSuspicious: true,
        suspiciousDomainPart: "energia-odciecie.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Groźba natychmiastowego odcięcia mediów",
        explanation: "Dostawcy energii nie odłączają prądu tego samego dnia z powodu rzekomej niedopłaty 18,40 zł.",
      },
      {
        title: "Brak numeru klienta i punktu poboru",
        explanation: "Wiadomość nie podaje numeru licznika ani adresu lokalu, a jedynie link do szybkiej płatności.",
      },
    ],
    tips: [
      "Saldo rachunków za media sprawdzaj w oficjalnym e-BOK dostawcy, a nie przez link w wiadomości.",
    ],
    category: "energetyka i rachunki",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Portal Ogłoszeń — Bezpieczna Przesyłka",
    senderEmail: "platnosci@ogloszenia-odbior-srodkow.example.invalid",
    senderExplanation:
      "Fałszywa domena podszywająca się pod system płatności portalu ogłoszeniowego.",
    recipient: "sprzedajacy@example.invalid",
    subject: "Kupujący opłacił Twój przedmiot — odbierz 450 zł",
    body: "Dobra wiadomość! Kupujący opłacił Twoje ogłoszenie i zamówił kuriera po odbiór paczki.\n\nAby odebrać środki w wysokości 450 zł, kliknij poniższy link i potwierdź dane swojej karty płatniczej (wraz z kodem CVV), na którą mamy przelać pieniądze.",
    receivedAt: "Dzisiaj, 12:27",
    links: [
      {
        label: "Odbierz płatność 450 zł",
        url: "https://ogloszenia-odbior-srodkow.example.invalid/odbierz/450",
        httpsNote: "Obca domena wyłudzająca dane karty pod pretekstem odbioru pieniędzy.",
        isSuspicious: true,
        suspiciousDomainPart: "ogloszenia-odbior-srodkow.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Prośba o kod CVV, aby „otrzymać” pieniądze",
        explanation: "Do odebrania przelewu nigdy nie podaje się numeru karty ani kodu CVV.",
      },
      {
        title: "Podejrzany adres domeny",
        explanation: "Domena ogloszenia-odbior-srodkow.example.invalid nie jest adresem prawdziwego portalu.",
      },
    ],
    tips: [
      "Gdy sprzedajesz w internecie, do otrzymania pieniędzy wystarczy numer rachunku bankowego — nigdy nie wpisuj danych karty.",
    ],
    category: "zakupy",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Poczta Chmurowa — limit miejsca",
    senderEmail: "admin@skrzynka-limit-99.example.invalid",
    senderExplanation:
      "Domena nadawcy nie odpowiada dostawcy poczty i próbuje wywołać obawę przed utratą e-maili.",
    recipient: "uzytkownik@example.invalid",
    subject: "Skrzynka zapełniona w 99% — nowe wiadomości są odrzucane",
    body: "Twoja skrzynka e-mail osiągnęła 99% pojemności.\n\nZaloguj się w ciągu 24 godzin, aby bezpłatnie zwiększyć limit miejsca i odzyskać 5 wstrzymanych wiadomości.",
    receivedAt: "Dzisiaj, 09:33",
    links: [
      {
        label: "Zwiększ limit skrzynki",
        url: "https://skrzynka-limit-99.example.invalid/weryfikacja",
        httpsNote: "Zewnętrzna domena imitująca komunikat administratora poczty.",
        isSuspicious: true,
        suspiciousDomainPart: "skrzynka-limit-99.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Obietnica „wstrzymanych wiadomości”",
        explanation: "Informacja o zablokowanych e-mailach ma skłonić do szybkiego wpisania hasła na podstawionej stronie.",
      },
      {
        title: "Obca domena administratora",
        explanation: "Adres skrzynka-limit-99.example.invalid nie należy do Twojego dostawcy poczty.",
      },
    ],
    tips: [
      "Zajętość skrzynki sprawdzaj bezpośrednio w ustawieniach swojego konta pocztowego, nigdy przez zewnętrzny link.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "Kadry — premia roczna",
    senderEmail: "benefity@firma-premie.example.invalid",
    senderExplanation:
      "Domena „firma-premie” różni się od właściwej domeny firmy, a załącznik to arkusz z makrami (.xlsm).",
    recipient: "pracownik@firma.example.invalid",
    subject: "Tabela premii kwartalnych — sprawdź swoją kwotę",
    body: "Cześć,\n\nW załączniku przesyłamy zaktualizowane zestawienie premii kwartalnych dla pracowników.\n\nAby zobaczyć dane dla swojego działu, otwórz arkusz i kliknij „Włącz zawartość” w pasku u góry programu Excel.",
    receivedAt: "Dzisiaj, 13:15",
    links: [],
    attachments: [
      {
        displayName: "Premie_Q4_2026.xlsm",
        realName: "Premie_Q4_2026.xlsm",
        size: "64 KB",
        explanation: "Arkusz .xlsm może zawierać złośliwe makra uruchamiane po kliknięciu „Włącz zawartość”.",
        isSuspicious: true,
      },
    ],
    verdict: "suspicious",
    clues: [
      {
        title: "Zachęta do włączenia makr",
        explanation: "Prośba o kliknięcie „Włącz zawartość” w pliku .xlsm to częsty sposób uruchamiania złośliwego kodu.",
      },
      {
        title: "Zmieniona domena nadawcy",
        explanation: "Adres firma-premie.example.invalid nie jest oficjalną domeną pracodawcy.",
      },
    ],
    tips: [
      "Nie włączaj makr w niespodziewanych dokumentach z poczty. Potwierdź plik bezpośrednio w dziale kadr.",
    ],
    category: "praca",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "System Opłat Drogowych — windykacja",
    senderEmail: "windykacja@autostrada-mandat-pl.example.invalid",
    senderExplanation:
      "Fałszywa domena „autostrada-mandat-pl” nie należy do żadnego oficjalnego systemu opłat drogowych, a treść straszy wysoką karą w 12 godzin.",
    recipient: "kierowca@example.invalid",
    subject: "Nieopłacony przejazd autostradą (16,20 zł) — uniknij kary 500 zł",
    body: "Informujemy, że kamera odcinkowa zarejestrowała nieopłacony przejazd pojazdu osobowego na kwotę 16,20 zł.\n\nJeśli nie opłacisz zaległości w ciągu 12 godzin za pomocą szybkiego linku poniżej, zostanie naliczona kara administracyjna w wysokości 500 zł.",
    receivedAt: "Dzisiaj, 12:12",
    links: [
      {
        label: "Opłać przejazd 16,20 zł",
        url: "https://autostrada-mandat-pl.example.invalid/platnosc",
        httpsNote: "Obca domena z frazą „mandat” próbująca wyłudzić dane karty pod pretekstem drobnej opłaty.",
        isSuspicious: true,
        suspiciousDomainPart: "autostrada-mandat-pl.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Brak numeru rejestracyjnego i odcinka drogi",
        explanation: "Wiadomość nie podaje ani numeru pojazdu, ani daty czy konkretnej autostrady.",
      },
      {
        title: "Groźba wysokiej kary w 12 godzin",
        explanation: "Skontrastowanie małej kwoty (16,20 zł) z dużą karą (500 zł) ma zmusić do szybkiego kliknięcia.",
      },
    ],
    tips: [
      "Ewentualne opłaty drogowe sprawdzaj wyłącznie w oficjalnej aplikacji przewoźnika lub na rządowym portalu wpisanym ręcznie.",
    ],
    category: "podróże",
    difficulty: "intermediate",
    active: true,
  },
  {
    senderName: "ePodpis — Dokument do podpisania",
    senderEmail: "dokumenty@epodpis-weryfikacja-konta.example.invalid",
    senderExplanation:
      "Zewnętrzna domena udająca usługę podpisu elektronicznego wymaga zalogowania się hasłem do skrzynki pocztowej.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Masz 1 pilny dokument do podpisu: Umowa_poufnosci_2026.pdf",
    body: "Dzień dobry,\n\nKontrahent przesłał Ci dokument wymagający akceptacji elektronicznej do końca dnia.\n\nKliknij poniższy przycisk i zaloguj się swoim służbowym adresem e-mail oraz hasłem do poczty, aby otworzyć i podpisać plik.",
    receivedAt: "Dzisiaj, 10:52",
    links: [
      {
        label: "Otwórz i podpisz dokument",
        url: "https://epodpis-weryfikacja-konta.example.invalid/sign/login",
        httpsNote: "Podejrzana domena zewnętrzna zbierająca firmowe dane logowania.",
        isSuspicious: true,
        suspiciousDomainPart: "epodpis-weryfikacja-konta.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Prośba o hasło do poczty, by otworzyć PDF",
        explanation: "Usługi podpisu elektronicznego nigdy nie wymagają podawania hasła do Twojej firmowej skrzynki pocztowej.",
      },
      {
        title: "Brak nazwy kontrahenta i podejrzana domena",
        explanation: "Ogólnikowy opis „Kontrahent” i obca domena epodpis-weryfikacja-konta.example.invalid wskazują na phishing.",
      },
    ],
    tips: [
      "Nigdy nie wpisuj hasła do służbowej poczty na stronach udających podgląd dokumentu lub podpis elektroniczny.",
    ],
    category: "praca",
    difficulty: "intermediate",
    active: true,
  },

  // =========================================================================
  // ADVANCED — SAFE (13)
  // =========================================================================
  {
    senderName: "Konto Chmurowe — bezpieczeństwo",
    senderEmail: "powiadomienia@chmura-konto.example.invalid",
    senderExplanation:
      "Spójna domena usługi i poprawna praktyka bezpieczeństwa: powiadomienie o zmianie hasła bez podawania bezpośredniego formularza logowania.",
    recipient: "uzytkownik@example.invalid",
    subject: "Potwierdzenie zmiany hasła do konta",
    body: "Dzień dobry,\n\nHasło do Twojego konta zostało zmienione dzisiaj o godz. 10:02 z przeglądarki Firefox (system Windows, lokalizacja: Polska).\n\nJeśli to Ty wprowadziłeś zmianę, nie musisz nic robić. Jeśli nie rozpoznajesz tej operacji, otwórz samodzielnie stronę serwisu w przeglądarce, przejdź do sekcji Bezpieczeństwo i unieważnij aktywne sesje.\n\nZespół bezpieczeństwa",
    receivedAt: "Dzisiaj, 10:03",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak pułapki z linkiem „Cofnij zmianę”",
        explanation: "Wiadomość instruuje, by samodzielnie otworzyć serwis zamiast podsuwać podejrzany link.",
      },
      {
        title: "Spokojny, rzeczowy komunikat",
        explanation: "Brak sztucznego odliczania czasu czy prośby o podanie starego hasła.",
      },
    ],
    tips: [
      "Gdy dostaniesz alert o zmianie hasła, której nie wykonywałeś, zawsze wejdź do ustawień konta ręcznie wpisanym adresem.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Kancelaria Prawna Nowak i Wspólnicy",
    senderEmail: "a.nowak@kancelaria-nowak.example.invalid",
    senderExplanation:
      "Korespondencja ze spójnej domeny kancelarii, z bezpiecznym plikiem PDF i propozycją potwierdzenia ustaleń telefonicznie.",
    recipient: "biuro@firma.example.invalid",
    subject: "Projekt aneksu nr 2 do umowy najmu — do uwag",
    body: "Dzień dobry,\n\nNawiązując do wczorajszej rozmowy, przesyłam w załączniku projekt aneksu nr 2 do umowy najmu lokalu na kolejny rok.\n\nProszę o przejrzenie zapisów w § 4 dotyczących terminu wypowiedzenia. Uwagi możemy omówić podczas zaplanowanej na czwartek rozmowy telefonicznej.\n\nZ poważaniem,\nAnna Nowak",
    receivedAt: "Wczoraj, 15:22",
    links: [],
    attachments: [
      {
        displayName: "Aneks_nr_2_projekt.pdf",
        realName: "Aneks_nr_2_projekt.pdf",
        size: "218 KB",
        explanation: "Zwykły plik PDF ze zgodnym rozszerzeniem i typowym rozmiarem dokumentu tekstowego.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak presji na pilną płatność lub logowanie",
        explanation: "Nadawca prosi wyłącznie o zapoznanie się z treścią dokumentu przed umówioną rozmową.",
      },
      {
        title: "Czyste metadane załącznika",
        explanation: "Rzeczywista nazwa Aneks_nr_2_projekt.pdf nie ukrywa skryptu ani pliku wykonywalnego.",
      },
    ],
    tips: [
      "Przed otwarciem dokumentów umownych zawsze sprawdź rzeczywiste rozszerzenie pliku i domenę nadawcy.",
    ],
    category: "praca",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Dział Bezpieczeństwa IT — Firma",
    senderEmail: "bezpieczenstwo@firma.example.invalid",
    senderExplanation:
      "Oficjalna domena firmowa i wewnętrzny link do instrukcji w intranecie bez żądania kodów MFA.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Przypomnienie: aktywacja kluczy U2F / aplikacji MFA do końca miesiąca",
    body: "Cześć,\n\nZgodnie z harmonogramem opublikowanym na spotkaniu ogólnym, do końca miesiąca przechodzimy na uwierzytelnianie dwuskładnikowe dla wszystkich kont pracowniczych.\n\nInstrukcję konfiguracji krok po kroku znajdziesz w firmowej bazie wiedzy. Nigdy nie prosimy o przesyłanie kodów jednorazowych e-mailem ani na czacie.\n\nZespół Bezpieczeństwa IT",
    receivedAt: "Poniedziałek, 09:00",
    links: [
      {
        label: "Instrukcja MFA w bazie wiedzy",
        url: "https://wiki.firma.example.invalid/bezpieczenstwo/mfa",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny wiki w firmowej domenie.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Rozsądny termin i spójny kontekst",
        explanation: "Wiadomość nawiązuje do firmowego harmonogramu i nie grozi natychmiastową blokadą konta.",
      },
      {
        title: "Spójność domen",
        explanation: "Zarówno nadawca, jak i link do instrukcji należą do domeny firma.example.invalid.",
      },
    ],
    tips: [
      "Konfigurację MFA wykonuj wyłącznie w oficjalnych ustawieniach konta, nigdy na zewnętrznych stronach z nieznanych linków.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Biuro Rachunkowe Bilans",
    senderEmail: "ksiegowosc@biuro-bilans.example.invalid",
    senderExplanation:
      "Spójny adres biura rachunkowego, rzeczowe podsumowanie bez pilnych zmian numeru konta i czysty dokument PDF.",
    recipient: "biuro@firma.example.invalid",
    subject: "Podsumowanie rozliczeń VAT i ZUS za listopad",
    body: "Dzień dobry,\n\nW załączniku przesyłamy miesięczne zestawienie wyliczonych składek ZUS oraz podatku VAT za listopad.\n\nTerminy ustawowe pozostają bez zmian (do 20. oraz 25. dnia miesiąca). Wpłaty należy kierować na przypisany mikrorachunek podatkowy oraz indywidualny numer składkowy ZUS.\n\nPozdrawiamy,\nBiuro Rachunkowe Bilans",
    receivedAt: "Wtorek, 10:15",
    links: [],
    attachments: [
      {
        displayName: "Zestawienie_listopad_2026.pdf",
        realName: "Zestawienie_listopad_2026.pdf",
        size: "184 KB",
        explanation: "Poprawny dokument PDF bez makr i bez ukrytego rozszerzenia.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak nagłej zmiany numeru rachunku",
        explanation: "Wiadomość odsyła do stałego mikrorachunku podatkowego i indywidualnego numeru ZUS.",
      },
      {
        title: "Bezpieczny załącznik i brak linków",
        explanation: "Dokument to czysty plik .pdf, a w treści nie ma linków do zewnętrznych formularzy.",
      },
    ],
    tips: [
      "Każdą nagłą prośbę o zmianę numeru konta bankowego kontrahenta zawsze weryfikuj telefonicznie.",
    ],
    category: "faktury",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "e-Urząd — powiadomienia",
    senderEmail: "powiadomienia@eurzad.gov.example.invalid",
    senderExplanation:
      "Powiadomienie o nowym piśmie w skrzynce elektronicznej bez bezpośredniego linku logowania i bez żądania danych.",
    recipient: "obywatel@example.invalid",
    subject: "Nowy dokument w Twojej skrzynce e-Doręczeń",
    body: "Dzień dobry,\n\nW Twojej skrzynce elektronicznej pojawiła się nowa korespondencja urzędowa (identyfikator przesyłki: ED-2026-44109).\n\nAby zapoznać się z treścią pisma, zaloguj się samodzielnie na oficjalnym portalu gov w przeglądarce za pomocą Profilu Zaufanego lub aplikacji mObywatel. Wiadomość została wygenerowana automatycznie.\n\nSystem powiadomień e-Urząd",
    receivedAt: "Dzisiaj, 08:45",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak linku do logowania i brak załączników",
        explanation: "Prawdziwe powiadomienia urzędowe informują jedynie o pojawieniu się pisma i każą zalogować się samodzielnie.",
      },
      {
        title: "Brak żądania opłat ani danych karty",
        explanation: "Treść nie zawiera żadnych gróźb ani formularzy do wypełnienia.",
      },
    ],
    tips: [
      "Do serwisów rządowych zawsze wchodź przez ręcznie wpisany adres oficjalnego portalu.",
    ],
    category: "urzędy",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Inspektor Ochrony Danych — Firma",
    senderEmail: "iod@firma.example.invalid",
    senderExplanation:
      "Rutynowy półroczny przegląd uprawnień z oficjalnej domeny firmowej z linkiem do wewnętrznego panelu oraz wyraźnym zakazem przesyłania haseł.",
    recipient: "kierownik@firma.example.invalid",
    subject: "Półroczny przegląd uprawnień zespołu w systemie CRM",
    body: "Cześć,\n\nZbliża się planowany półroczny przegląd dostępów do zasobów działowych. Prosimy o potwierdzenie do piątku, które osoby w Twoim zespole nadal potrzebują roli edytora w CRM.\n\nListę uprawnień znajdziesz w panelu audytowym w firmowej sieci. Przypominamy, że nigdy nie prosimy o przesyłanie haseł ani danych osobowych klientów w treści e-maila.\n\nPozdrawiam,\nInspektor Ochrony Danych",
    receivedAt: "Wtorek, 11:05",
    links: [
      {
        label: "Otwórz panel przeglądu dostępów",
        url: "https://audyt.firma.example.invalid/uprawnienia/crm",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny audyt w firmowej domenie firma.example.invalid.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Spójna domena nadawcy i panelu",
        explanation: "Zarówno nadawca (iod@firma.example.invalid), jak i link (audyt.firma.example.invalid) należą do tej samej domeny firmowej.",
      },
      {
        title: "Realistyczny termin i zasady higieny danych",
        explanation: "Wiadomość nie wymusza natychmiastowej reakcji i wyraźnie przestrzega przed wysyłaniem haseł mailem.",
      },
    ],
    tips: [
      "Przy wewnętrznych prośbach o audyt zawsze porównuj pełną domenę główną linku z domeną Twojej firmy.",
    ],
    category: "praca",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Ubezpieczenia Pewność — obsługa polis",
    senderEmail: "polisy@ubezpieczenia-pewnosc.example.invalid",
    senderExplanation:
      "Spójna domena ubezpieczyciela, bezpieczny załącznik PDF z ofertą oraz odesłanie do samodzielnego kontaktu z doradcą lub portalu klienta.",
    recipient: "klient@example.invalid",
    subject: "Przypomnienie o wygaśnięciu polisy OC nr POL/2026/5541 za 21 dni",
    body: "Dzień dobry,\n\nPrzypominamy, że za 21 dni kończy się okres ochrony Twojej polisy OC nr POL/2026/5541.\n\nW załączniku przesyłamy podsumowanie wariantów odnowienia w formacie PDF. Jeśli zechcesz wprowadzić zmiany w zakresie ochrony, zaloguj się samodzielnie w portalu klienta lub skontaktuj ze swoim stałym doradcą.\n\nUbezpieczenia Pewność S.A.",
    receivedAt: "Wczoraj, 10:28",
    links: [],
    attachments: [
      {
        displayName: "Oferta_odnowienia_POL_2026_5541.pdf",
        realName: "Oferta_odnowienia_POL_2026_5541.pdf",
        size: "245 KB",
        explanation: "Czysty dokument PDF o zgodnej nazwie wyświetlanej i rzeczywistej.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Wyprzedzenie 21 dni bez presji",
        explanation: "Wiadomość daje dużo czasu na decyzję i nie straszy natychmiastową karą ani blokadą.",
      },
      {
        title: "Brak linków płatniczych i czysty PDF",
        explanation: "Nadawca odsyła do samodzielnego logowania w portalu klienta, a załącznik nie ukrywa podwójnego rozszerzenia.",
      },
    ],
    tips: [
      "Przed opłaceniem odnowienia polisy zawsze zweryfikuj numer rachunku w portalu ubezpieczyciela.",
    ],
    category: "finanse",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Dział Prawny — Firma",
    senderEmail: "prawny@firma.example.invalid",
    senderExplanation:
      "Wewnętrzny komunikat z oficjalnej domeny firmy z linkiem do firmowego intranetu, rozsądnym terminem i bez żądania hasła.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Aktualizacja regulaminu pracy zdalnej — do zapoznania do końca miesiąca",
    body: "Cześć,\n\nW firmowym intranecie opublikowaliśmy zaktualizowany tekst regulaminu pracy zdalnej, który wejdzie w życie od nowego kwartału.\n\nProsimy o zapoznanie się z dokumentem w wolnej chwili do końca miesiąca. W razie pytań prawnych zapraszamy na otwarty dyżur w środę na firmowym komunikatorze.\n\nPozdrawiamy,\nDział Prawny",
    receivedAt: "Środa, 09:40",
    links: [
      {
        label: "Przeczytaj regulamin w intranecie",
        url: "https://intranet.firma.example.invalid/dokumenty/praca-zdalna",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny intranet w firmowej domenie firma.example.invalid.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Spójna domena nadawcy i intranetu",
        explanation: "Adres prawny@firma.example.invalid oraz link intranet.firma.example.invalid należą do tej samej firmowej domeny.",
      },
      {
        title: "Brak pilnej presji i brak formularza hasła",
        explanation: "Wiadomość daje czas do końca miesiąca i odsyła pytania na firmowy komunikator.",
      },
    ],
    tips: [
      "Zawsze sprawdzaj, czy poddomena intranetu rzeczywiście kończy się właściwą domeną główną Twojej firmy.",
    ],
    category: "praca",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Bank Wspólny — powiadomienia",
    senderEmail: "powiadomienia@bankwspolny.example.invalid",
    senderExplanation:
      "Prawidłowo skonstruowane powiadomienie bankowe: właściwa domena banku, brak linków logowania i wyraźne odesłanie do ręcznego wejścia w bankowość.",
    recipient: "klient@example.invalid",
    subject: "Roczne zestawienie opłat za 2026 rok jest gotowe w bankowości",
    body: "Dzień dobry,\n\nW Twojej skrzynce wiadomości w bankowości internetowej udostępniliśmy ustawowe zestawienie opłat za prowadzenie rachunku za miniony rok.\n\nDokument ma charakter wyłącznie informacyjny. Aby go pobrać, zaloguj się samodzielnie w aplikacji mobilnej lub wpisując adres banku w przeglądarce — ta wiadomość nie zawiera linków logowania.\n\nBank Wspólny",
    receivedAt: "Dzisiaj, 08:10",
    links: [],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Brak linku logowania i brak załączników",
        explanation: "Wiadomość informuje o dokumencie w systemie bankowym bez podsuwania zewnętrznego przycisku logowania.",
      },
      {
        title: "Dokładna, niezmieniona domena banku",
        explanation: "Adres bankwspolny.example.invalid nie zawiera podejrzanych dopisków typu „-weryfikacja” ani „-bezpieczenstwo”.",
      },
    ],
    tips: [
      "Do bankowości internetowej zawsze wchodź ręcznie lub przez oficjalną aplikację, nawet gdy komunikat wygląda wiarygodnie.",
    ],
    category: "bankowość",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Dział Finansów — Firma",
    senderEmail: "finanse@firma.example.invalid",
    senderExplanation:
      "Rutynowe przypomnienie o rozliczeniu delegacji z oficjalnej domeny firmowej z linkiem do wewnętrznego systemu finansowego.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Przypomnienie: rozliczenie wyjazdów służbowych za listopad",
    body: "Cześć,\n\nPrzypominamy o uzupełnieniu rachunków za listopadowe delegacje w naszym systemie finansowym do piątku do godz. 15:00.\n\nSkany faktur dodajemy bezpośrednio w panelu rozliczeń — nie wysyłaj proszę danych kart firmowych w odpowiedzi na ten e-mail.\n\nPozdrawiamy,\nDział Finansów",
    receivedAt: "Czwartek, 10:05",
    links: [
      {
        label: "Otwórz panel rozliczeń delegacji",
        url: "https://finanse.firma.example.invalid/delegacje",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny finanse w firmowej domenie.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "Wewnętrzna domena i brak prośby o dane karty",
        explanation: "Wiadomość pochodzi z domeny firmy i wyraźnie prosi, aby nie wysyłać danych kart e-mailem.",
      },
      {
        title: "Brak nietypowego przelewu zewnętrznego",
        explanation: "Treść dotyczy standardowej procedury rozliczeniowej, a nie pilnego przelewu do nowego kontrahenta.",
      },
    ],
    tips: [
      "Wewnętrzne linki zawsze weryfikuj pod kątem literówek i dodatkowych myślników w głównej domenie.",
    ],
    category: "finanse",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Kancelaria Notarialna Kowalczyk",
    senderEmail: "kancelaria@notariusz-kowalczyk.example.invalid",
    senderExplanation:
      "Spójna domena kancelarii, bezpieczny projekt dokumentu PDF oraz brak linków i próśb o pilne przelewy przed spotkaniem.",
    recipient: "klient@example.invalid",
    subject: "Projekt pełnomocnictwa przed piątkowym spotkaniem w kancelarii",
    body: "Dzień dobry,\n\nW załączniku przesyłam do wglądu projekt pełnomocnictwa przygotowany przed naszym piątkowym spotkaniem o godz. 11:00.\n\nProszę o sprawdzenie poprawności danych osobowych oraz zabranie ze sobą ważnego dowodu osobistego. Ewentualne uwagi wprowadzimy na miejscu przed podpisaniem aktu.\n\nZ poważaniem,\nJan Kowalczyk — Kancelaria Notarialna",
    receivedAt: "Wczoraj, 16:30",
    links: [],
    attachments: [
      {
        displayName: "Projekt_pelnomocnictwa.pdf",
        realName: "Projekt_pelnomocnictwa.pdf",
        size: "132 KB",
        explanation: "Zwykły dokument PDF bez makr i bez ukrytego rozszerzenia.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak żądania zaliczki ani skanu dowodu mailem",
        explanation: "Notariusz prosi o okazanie dowodu na miejscu, a nie o przesłanie jego zdjęcia w odpowiedzi.",
      },
      {
        title: "Czysty załącznik PDF",
        explanation: "Rzeczywista nazwa pliku kończy się na .pdf i jest zgodna z nazwą wyświetlaną.",
      },
    ],
    tips: [
      "Nie wysyłaj skanów dowodu osobistego na niezweryfikowane adresy e-mail — w razie wątpliwości zadzwoń do kancelarii.",
    ],
    category: "usługi publiczne",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Zespół DevOps — Firma",
    senderEmail: "devops@firma.example.invalid",
    senderExplanation:
      "Zapowiedź planowanej rotacji kluczy z firmowego adresu, 10-dniowy zapas czasu, link do wewnętrznej dokumentacji i wyraźny zakaz przesyłania kluczy prywatnych.",
    recipient: "programista@firma.example.invalid",
    subject: "Planowana rotacja kluczy SSH na środowisku testowym (za 10 dni)",
    body: "Cześć,\n\nZa 10 dni przeprowadzimy rutynową rotację kluczy dostępowych SSH na serwerach testowych zgodnie z polityką bezpieczeństwa.\n\nInstrukcję wygenerowania nowej pary kluczy i dodania klucza publicznego znajdziesz w wewnętrznej dokumentacji. Przypominamy: nigdy nie przesyłaj klucza prywatnego ani hasła przez e-mail ani komunikator.\n\nZespół DevOps",
    receivedAt: "Wtorek, 14:00",
    links: [
      {
        label: "Instrukcja rotacji kluczy SSH",
        url: "https://docs.firma.example.invalid/devops/rotacja-ssh",
        httpsNote: "Link prowadzi do wewnętrznej poddomeny docs w firmowej domenie firma.example.invalid.",
        isSuspicious: false,
      },
    ],
    attachments: [],
    verdict: "safe",
    clues: [
      {
        title: "10-dniowy termin i brak prośby o dane poufne",
        explanation: "Wiadomość nie wywiera panicznej presji i wyraźnie przypomina o nieudostępnianiu klucza prywatnego.",
      },
      {
        title: "Spójność domeny firmowej",
        explanation: "Zarówno nadawca, jak i link do dokumentacji należą do domeny firma.example.invalid.",
      },
    ],
    tips: [
      "Prawdziwy zespół IT lub DevOps nigdy nie prosi o przesłanie hasła, kodu MFA ani klucza prywatnego.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Fundacja Pomocna Dłoń — podsumowanie",
    senderEmail: "darczyncy@fundacja-dlon.example.invalid",
    senderExplanation:
      "Neutralne zestawienie rocznych darowizn w bezpiecznym PDF ze spójnej domeny fundacji, bez linków płatniczych ani próśb o dane.",
    recipient: "darczynca@example.invalid",
    subject: "Roczne zestawienie darowizn za 2026 rok do rozliczenia PIT",
    body: "Dzień dobry,\n\nDziękujemy za regularne wsparcie naszej fundacji w 2026 roku. W załączniku przesyłamy zbiorcze zestawienie przekazanych darowizn, które może ułatwić roczne rozliczenie podatkowe.\n\nWiadomość ma charakter informacyjny — nie wymaga żadnej odpowiedzi ani wpłaty.\n\nZ wyrazami wdzięczności,\nFundacja Pomocna Dłoń",
    receivedAt: "Poniedziałek, 10:20",
    links: [],
    attachments: [
      {
        displayName: "Zestawienie_darowizn_2026.pdf",
        realName: "Zestawienie_darowizn_2026.pdf",
        size: "112 KB",
        explanation: "Bezpieczny dokument PDF ze zgodną nazwą wyświetlaną i rzeczywistą.",
        isSuspicious: false,
      },
    ],
    verdict: "safe",
    clues: [
      {
        title: "Brak linków do logowania i płatności",
        explanation: "Wiadomość nie kieruje na żaden formularz ani nie prosi o numer PESEL lub dane bankowe.",
      },
      {
        title: "Spójny nadawca i czysty plik PDF",
        explanation: "Domena odpowiada nazwie fundacji, a załącznik ma pojedyncze rozszerzenie .pdf.",
      },
    ],
    tips: [
      "Przed uwzględnieniem zestawienia w rozliczeniu PIT porównaj kwoty z historią własnych przelewów w banku.",
    ],
    category: "finanse",
    difficulty: "advanced",
    active: true,
  },

  // =========================================================================
  // ADVANCED — SUSPICIOUS (7)
  // =========================================================================
  {
    senderName: "Księgowość — faktura",
    senderEmail: "faktura@rozliczenia-dostawcy.example.invalid",
    senderExplanation:
      "Adres nadawcy nie pasuje do stałego kontrahenta, a załącznik ukrywa plik wykonywalny pod podwójnym rozszerzeniem.",
    recipient: "biuro@firma.example.invalid",
    subject: "Zaległa faktura FV/2026/918 — pilne przed windykacją",
    body: "Dzień dobry,\n\nW załączniku przesyłamy duplikat zaległej faktury za usługi IT. Ze względu na zamknięcie okresu prosimy o uregulowanie należności dzisiaj do 16:00, aby uniknąć przekazania sprawy do windykacji.",
    receivedAt: "Dzisiaj, 10:17",
    links: [],
    attachments: [
      {
        displayName: "Faktura_FV_2026_918.pdf",
        realName: "Faktura_FV_2026_918.pdf.exe",
        size: "24 KB",
        explanation: "Podwójne rozszerzenie .pdf.exe ukrywa program wykonywalny mogący zainstalować złośliwe oprogramowanie.",
        isSuspicious: true,
      },
    ],
    verdict: "suspicious",
    clues: [
      {
        title: "Podwójne rozszerzenie załącznika",
        explanation: "Rzeczywista nazwa pliku kończy się na .exe, mimo że nazwa wyświetlana sugeruje dokument PDF.",
      },
      {
        title: "Presja windykacyjna",
        explanation: "Straszenie przekazaniem sprawy do windykacji tego samego dnia ma wymusić szybkie otwarcie pliku.",
      },
    ],
    tips: [
      "Zawsze sprawdzaj rzeczywiste rozszerzenie załącznika przed otwarciem.",
      "Zaległe faktury potwierdzaj u dostawcy znanym kanałem kontaktu.",
    ],
    category: "faktury",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Marek Kowalski (Prezes Zarządu)",
    senderEmail: "m.kowalski@firma-zarzad.example.invalid",
    senderExplanation:
      "Klasyczny atak BEC (podszycie pod przełożonego): domena „firma-zarzad” różni się od właściwej domeny firmowej „firma”.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Pilny przelew jeszcze przed 15:00 — poufne",
    body: "Cześć,\n\nJestem właśnie na spotkaniu z inwestorem i nie mogę rozmawiać przez telefon.\n\nPotrzebuję, żebyś pilnie zlecił przelew na 38 500 zł dla nowego doradcy przed sesją o 15:00. Ze względu na poufność transakcji nie konsultuj tego jeszcze z działem prawnym — dane do przelewu wyślę w odpowiedzi, jak potwierdzisz, że jesteś przy komputerze.\n\nMarek",
    receivedAt: "Dzisiaj, 13:48",
    links: [],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Subtelnie zmieniona domena nadawcy",
        explanation: "Adres firma-zarzad.example.invalid nie jest firmową domeną firma.example.invalid.",
      },
      {
        title: "Izolacja ofiary i zakaz weryfikacji",
        explanation: "Twierdzenie, że nadawca nie może rozmawiać, oraz prośba o poufność i pominięcie procedur to znak rozpoznawczy ataku BEC.",
      },
    ],
    tips: [
      "Nietypowe prośby o pilny przelew od przełożonego zawsze potwierdzaj drugim kanałem (np. oddzwaniając na znany numer).",
    ],
    category: "praca",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Kwarantanna Poczty — raport dzienny",
    senderEmail: "kwarantanna@poczta-ochrona.example.invalid",
    senderExplanation:
      "Domena „poczta-ochrona” podszywa się pod firmowy filtr antyspamowy, a załącznik .html służy do wyłudzenia hasła lokalnie w przeglądarce.",
    recipient: "pracownik@firma.example.invalid",
    subject: "3 zablokowane wiadomości wymagają Twojej decyzji",
    body: "Automatyczny filtr bezpieczeństwa zatrzymał 3 wiadomości przychodzące (w tym od działu księgowości).\n\nOtwórz załączony raport HTML i zaloguj się swoimi danymi firmowymi, aby zwolnić wiadomości do skrzynki odbiorczej przed automatycznym usunięciem o północy.",
    receivedAt: "Dzisiaj, 08:55",
    links: [],
    attachments: [
      {
        displayName: "Raport_kwarantanny.html",
        realName: "Raport_kwarantanny.html",
        size: "14 KB",
        explanation: "Załącznik HTML otwiera lokalną stronę w przeglądarce, która często imituje ekran logowania i przesyła hasło atakującemu.",
        isSuspicious: true,
      },
    ],
    verdict: "suspicious",
    clues: [
      {
        title: "Załącznik w formacie .html z formularzem logowania",
        explanation: "Prawdziwe raporty kwarantanny nie wymagają wpisywania hasła w załączonym pliku HTML.",
      },
      {
        title: "Obca domena systemu pocztowego",
        explanation: "Nadawca poczta-ochrona.example.invalid nie należy do firmowej infrastruktury firma.example.invalid.",
      },
    ],
    tips: [
      "Traktuj załączniki .html i .htm z dużą ostrożnością — są często używane do omijania filtrów linków.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "e-Sąd — doręczenie elektroniczne",
    senderEmail: "doreczenia@esad-wezwanie.example.invalid",
    senderExplanation:
      "Podszycie pod portal sądowy z nieoficjalną domeną oraz załącznikiem archiwum ZIP, które może zawierać złośliwy skrypt.",
    recipient: "odbiorca@example.invalid",
    subject: "Zawiadomienie o rozprawie — sygn. akt VI Nc 4102/26",
    body: "Szanowny Odbiorco,\n\nW systemie zarejestrowano wezwanie do zapłaty w sprawie o sygnaturze VI Nc 4102/26.\n\nProsimy o niezwłoczne zapoznanie się z treścią nakazu w załączonym archiwum ZIP. Brak reakcji w ciągu 48 godzin spowoduje nadanie klauzuli wykonalności.",
    receivedAt: "Dzisiaj, 09:20",
    links: [],
    attachments: [
      {
        displayName: "Nakaz_zaplaty_VI_Nc_4102.pdf",
        realName: "Nakaz_zaplaty_VI_Nc_4102.zip",
        size: "312 KB",
        explanation: "Załącznik podaje się za PDF, lecz w rzeczywistości jest archiwum ZIP często używanym do przemycania plików .js lub .lnk.",
        isSuspicious: true,
      },
    ],
    verdict: "suspicious",
    clues: [
      {
        title: "Niezgodność nazwy wyświetlanej i rzeczywistej",
        explanation: "Plik udaje dokument .pdf, ale ma rozszerzenie .zip.",
      },
      {
        title: "Nieoficjalna domena i 48-godzinna groźba",
        explanation: "Sądy nie wysyłają nakazów zapłaty w plikach ZIP z komercyjnie brzmiących domen.",
      },
    ],
    tips: [
      "Pisma sądowe weryfikuj wyłącznie po samodzielnym zalogowaniu się na oficjalnym portalu informacyjnym sądów.",
    ],
    category: "urzędy",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Dział Bezpieczeństwa — Bank Wspólny",
    senderEmail: "powiadomienia@logowanie.bankwspolny-weryfikacja.example.invalid",
    senderExplanation:
      "Podstępna domena z nazwą banku w poddomenie/fragmencie nazwy: właściwa domena to bankwspolny-weryfikacja.example.invalid, a nie bankwspolny.example.invalid.",
    recipient: "klient@example.invalid",
    subject: "Potwierdź anulowanie przelewu BLIK na kwotę 2 490 zł",
    body: "Dzień dobry,\n\nZarejestrowaliśmy zlecenie przelewu natychmiastowego na kwotę 2 490,00 zł do nieznanego odbiorcy.\n\nJeśli nie zlecałeś tej transakcji, skorzystaj z poniższego formularza weryfikacji w ciągu 15 minut, aby zablokować przelew i cofnąć autoryzację.",
    receivedAt: "Dzisiaj, 14:05",
    links: [
      {
        label: "Anuluj nieautoryzowany przelew",
        url: "https://logowanie.bankwspolny-weryfikacja.example.invalid/anuluj",
        httpsNote: "Mimo szyfrowania HTTPS główna domena to bankwspolny-weryfikacja.example.invalid, a nie domena banku.",
        isSuspicious: true,
        suspiciousDomainPart: "bankwspolny-weryfikacja.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Fałszywa domena wyglądająca na oficjalną",
        explanation: "Dopisek „-weryfikacja” zmienia główną domenę na zupełnie inną niż bankwspolny.example.invalid.",
      },
      {
        title: "Wykorzystanie strachu przed utratą pieniędzy",
        explanation: "15-minutowe okno na „anulowanie przelewu” ma zmusić ofiarę do szybkiego wpisania danych logowania.",
      },
    ],
    tips: [
      "Sprawdź historię transakcji bezpośrednio w aplikacji banku lub zadzwoń na oficjalną infolinię.",
      "Czytaj domenę od prawej strony — liczy się główna nazwa domeny, a nie słowa przed myślnikiem lub kropką.",
    ],
    category: "bankowość",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Hurtownia BiuroPlus — rozliczenia",
    senderEmail: "rozliczenia@hurtownia-biuro-pl.example.invalid",
    senderExplanation:
      "Atak typu Vendor Email Compromise: obca domena z dopiskiem „-pl” podszywa się pod dostawcę, żąda nagłej zmiany numeru rachunku przed przelewem i dołącza dokument Word z makrami (.docm).",
    recipient: "ksiegowosc@firma.example.invalid",
    subject: "Aktualizacja numeru konta bankowego — prośba przed dzisiejszym przelewem",
    body: "Dzień dobry,\n\nW związku z trwającym audytem w naszym dotychczasowym banku uprzejmie prosimy o skierowanie dzisiejszej płatności za fakturę FV/12/402 na nasz tymczasowy rachunek techniczny.\n\nZaktualizowane oświadczenie z nowym numerem konta zamieszczamy w załączonym dokumencie — po otwarciu prosimy o włączenie edycji, aby wyświetlić pieczęć księgową.\n\nPozdrawiamy,\nDział Rozliczeń BiuroPlus",
    receivedAt: "Dzisiaj, 11:34",
    links: [],
    attachments: [
      {
        displayName: "Oswiadczenie_zmiana_rachunku.docx",
        realName: "Oswiadczenie_zmiana_rachunku.docm",
        size: "92 KB",
        explanation: "Plik udaje zwykły dokument .docx, ale w rzeczywistości jest plikiem .docm obsługującym makra mogące uruchomić złośliwy kod.",
        isSuspicious: true,
      },
    ],
    verdict: "suspicious",
    clues: [
      {
        title: "Nagła prośba o zmianę rachunku przed przelewem",
        explanation: "Przekierowanie płatności na „tymczasowy rachunek techniczny” w ostatniej chwili to klasyczny schemat wyłudzenia przelewów firmowych.",
      },
      {
        title: "Ukryte rozszerzenie .docm z makrami",
        explanation: "Rzeczywista nazwa pliku kończy się na .docm, a treść nakłania do włączenia edycji/makr.",
      },
    ],
    tips: [
      "Każdą prośbę o zmianę numeru konta kontrahenta potwierdzaj telefonicznie pod numerem zapisanym wcześniej w umowie.",
      "Nie uruchamiaj makr w dokumentach .docm i .xlsm otrzymanych e-mailem.",
    ],
    category: "faktury",
    difficulty: "advanced",
    active: true,
  },
  {
    senderName: "Panel Chmurowy — wygasający token SSO",
    senderEmail: "sso@logowanie.firma-auth.example.invalid",
    senderExplanation:
      "Podstępna domena z nazwą firmy przed myślnikiem: główna domena to firma-auth.example.invalid, a nie firmowa domena firma.example.invalid.",
    recipient: "pracownik@firma.example.invalid",
    subject: "Wymagane odświeżenie sesji SSO — wygaśnięcie za 20 minut",
    body: "Cześć,\n\nTwój token jednokrotnego logowania (SSO) wymaga pilnego odnowienia po migracji serwera poczty i kalendarza.\n\nJeśli nie zatwierdzisz sesji w ciągu 20 minut i nie wpiszesz bieżącego 6-cyfrowego kodu z aplikacji uwierzytelniającej, utracisz dostęp do spotkań oraz plików zespołowych.",
    receivedAt: "Dzisiaj, 13:22",
    links: [
      {
        label: "Odśwież sesję SSO teraz",
        url: "https://logowanie.firma-auth.example.invalid/sso/verify",
        httpsNote: "Mimo HTTPS główna domena to firma-auth.example.invalid, a nie właściwa domena firmy.",
        isSuspicious: true,
        suspiciousDomainPart: "firma-auth.example.invalid",
      },
    ],
    attachments: [],
    verdict: "suspicious",
    clues: [
      {
        title: "Podszycie przez domenę z myślnikiem",
        explanation: "Adres logowanie.firma-auth.example.invalid należy do obcej domeny firma-auth, a nie do firma.example.invalid.",
      },
      {
        title: "Wymuszenie podania kodu MFA pod presją 20 minut",
        explanation: "Wyłudzenie 6-cyfrowego kodu jednorazowego na podstawionej stronie pozwala atakującemu przejąć aktywną sesję.",
      },
    ],
    tips: [
      "Sprawdzaj główną domenę linku przed wpisaniem hasła lub kodu MFA — samo słowo „firma” przed myślnikiem nie czyni adresu bezpiecznym.",
    ],
    category: "konta i bezpieczeństwo",
    difficulty: "advanced",
    active: true,
  },
];

export const simulationSeedScenarios: ScenarioContent[] = [
  ...coreSimulationSeedScenarios,
  ...csvSimulationSeedScenarios,
];

export interface SeedSimulationScenariosResult {
  insertedCount: number;
  existingCount: number;
  totalCount: number;
}

export async function seedSimulationScenarios(): Promise<SeedSimulationScenariosResult> {
  const validatedScenarios = simulationSeedScenarios.map((scenario) =>
    scenarioContentSchema.parse(scenario),
  );

  const inserted = await db
    .insert(simulationScenariosTable)
    .values(
      validatedScenarios.map((scenario) => ({
        ...scenario,
        contentHash: getScenarioContentHash(scenario),
      })),
    )
    .onConflictDoNothing({ target: simulationScenariosTable.contentHash })
    .returning({ id: simulationScenariosTable.id });

  return {
    insertedCount: inserted.length,
    existingCount: validatedScenarios.length - inserted.length,
    totalCount: validatedScenarios.length,
  };
}
