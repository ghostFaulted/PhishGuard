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
  // BEGINNER — SAFE (5)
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

  // =========================================================================
  // BEGINNER — SUSPICIOUS (5)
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

  // =========================================================================
  // INTERMEDIATE — SAFE (5)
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

  // =========================================================================
  // INTERMEDIATE — SUSPICIOUS (5)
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

  // =========================================================================
  // ADVANCED — SAFE (5)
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

  // =========================================================================
  // ADVANCED — SUSPICIOUS (5)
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
