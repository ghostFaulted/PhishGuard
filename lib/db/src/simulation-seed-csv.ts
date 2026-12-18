import type { ScenarioContent } from "./schema/simulation-scenarios";

export const csvSimulationSeedScenarios: ScenarioContent[] = [
  {
    "senderName": "InPost Obsługa Przesyłek",
    "senderEmail": "powiadomienia@inpost-dostawa-pl.com",
    "senderExplanation": "Fałszywa domena podszywająca się pod InPost (oficjalna to inpost.pl).",
    "recipient": "jan.kowalski@firma-example.pl",
    "subject": "Paczka nr PL92837461 zatrzymana w magazynie - wymagana dopłata 4,99 zł",
    "body": "Szanowny Kliencie,\n\nTwoja przesyłka nie mogła zostać doręczona z powodu błędnego adresu. Ureguluj drobną dopłatę w wysokości 4,99 zł w ciągu 24 godzin, aby uniknąć zwrotu do nadawcy.\n\nPozdrawiamy,\nZespół InPost",
    "receivedAt": "2026-12-10 08:14",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Sprawdź status przesyłki bezpośrednio w aplikacji InPost Mobile lub na stronie inpost.pl."
    ],
    "category": "Kurierzy",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "PKO Bank Polski - Bezpieczeństwo",
    "senderEmail": "alert@pkobp-weryfikacja.net",
    "senderExplanation": "Bank nie korzysta z domeny .net ani nie wysyła linków do odblokowania konta.",
    "recipient": "anna.nowak@firma-example.pl",
    "subject": "Pilne: Zablokowaliśmy dostęp do Twojego konta iPKO",
    "body": "Szanowny Kliencie,\n\nWykryliśmy nieautoryzowane logowanie z nowego urządzenia w Warszawie. Potwierdź swoją tożsamość niezwłocznie, aby odblokować dostęp do środków.\n\nDział Bezpieczeństwa",
    "receivedAt": "2026-12-11 19:42",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Nigdy nie loguj się do banku przez link w e-mailu. Wpisz adres ręcznie w przeglądarce."
    ],
    "category": "Bankowość",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Dział Kadr i Płac (HR)",
    "senderEmail": "hr@firma-wewnetrzna-aktualizacja.pl",
    "senderExplanation": "Zewnętrzna domena udająca wewnętrzny dział HR firmy.",
    "recipient": "piotr.zielinski@firma-example.pl",
    "subject": "Nowa siatka płac i premie świąteczne 2026 - zapoznaj się",
    "body": "Cześć,\n\nW załączniku znajdziesz zaktualizowaną tabelę wynagrodzeń obowiązującą od stycznia. Prosimy o zalogowanie się kontem służbowym w celu potwierdzenia odbioru dokumentu.\n\nPozdrawiamy,\nDział HR",
    "receivedAt": "2026-12-12 10:05",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "W razie wątpliwości skontaktuj się z działem HR przez firmowy komunikator lub telefonicznie."
    ],
    "category": "HR i płace",
    "difficulty": "advanced",
    "active": true
  },
  {
    "senderName": "mObywatel / gov.pl",
    "senderEmail": "powiadomienie@gov-e-uslugi.org",
    "senderExplanation": "Polskie instytucje rządowe używają wyłącznie domeny .gov.pl, a nie .org.",
    "recipient": "maria.wisniewska@firma-example.pl",
    "subject": "Masz nową wiadomość w skrzynce e-Doręczeń - mandat karny",
    "body": "Dzień dobry,\n\nW Twoim profilu pojawiło się wezwanie do zapłaty z tytułu wykroczenia drogowego. Brak płatności w terminie 3 dni spowoduje wszczęcie postępowania egzekucyjnego.\n\nSystem e-Doręczeń",
    "receivedAt": "2026-12-13 14:20",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zaloguj się bezpośrednio na oficjalnym portalu gov.pl lub w aplikacji mObywatel."
    ],
    "category": "Urzędy",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "IT Helpdesk",
    "senderEmail": "support@m365-reset-hasla.pl",
    "senderExplanation": "Domena zewnętrzna podszywająca się pod Microsoft 365 i firmowe IT.",
    "recipient": "tomasz.kaminski@firma-example.pl",
    "subject": "Twoje hasło do poczty wygasa dzisiaj o 17:00",
    "body": "Automatyczne powiadomienie:\n\nTwoje hasło służbowe straci ważność za kilka godzin. Aby zachować ciągłość pracy i nie stracić dostępu do poczty, kliknij poniższy link i wprowadź obecne hasło.",
    "receivedAt": "2026-12-14 11:30",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Dział IT nigdy nie prosi o podanie obecnego hasła przez link z wiadomości e-mail."
    ],
    "category": "IT i konto",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Allegro Finanse",
    "senderEmail": "rozliczenia@allegro-centrum-pomocy.info",
    "senderExplanation": "Fałszywa domena .info zamiast oficjalnej allegro.pl.",
    "recipient": "katarzyna.lewandowska@firma-example.pl",
    "subject": "Zwrot środków za anulowane zamówienie #8849201",
    "body": "Dzień dobry,\n\nSprzedający anulował Twoje zamówienie. Aby otrzymać natychmiastowy zwrot 349,00 zł na kartę, uzupełnij formularz weryfikacyjny pod poniższym linkiem.",
    "receivedAt": "2026-12-15 16:08",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zwroty na platformach zakupowych są realizowane automatycznie bez podawania danych karty."
    ],
    "category": "Zakupy online",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Marek Kowalski (Prezes)",
    "senderEmail": "m.kowalski.ceo@gmail.com",
    "senderExplanation": "Prywatny adres Gmail użyty do podszycia się pod przełożonego (CEO Fraud).",
    "recipient": "ksiegowosc@firma-example.pl",
    "subject": "Szybka prośba - jestem na spotkaniu",
    "body": "Cześć,\n\nPotrzebuję pilnej przysługi. Jestem teraz na ważnym spotkaniu z inwestorami i nie mogę rozmawiać. Czy możesz szybko opłacić fakturę proforma dla naszego nowego kontrahenta? Odezwij się od razu mailem.\n\nMarek",
    "receivedAt": "2026-12-16 09:50",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zawsze potwierdzaj nietypowe prośby o płatność innym kanałem, np. telefonicznie."
    ],
    "category": "CEO Fraud",
    "difficulty": "advanced",
    "active": true
  },
  {
    "senderName": "PGE Obrót S.A.",
    "senderEmail": "faktury@pge-energiapl.com",
    "senderExplanation": "Fałszywa domena podszywająca się pod dostawcę energii.",
    "recipient": "adam.wojcik@firma-example.pl",
    "subject": "Wezwanie do zapłaty - zagrożenie odłączeniem energii",
    "body": "Dzień dobry,\n\nOdnotowaliśmy zaległość w wysokości 142,80 zł na Twoim koncie rozliczeniowym. Brak wpłaty do jutra będzie skutkował wstrzymaniem dostaw prądu.",
    "receivedAt": "2026-12-16 15:12",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Sprawdź saldo i historię faktur bezpośrednio w swoim panelu klienta (eBOK)."
    ],
    "category": "Rachunki",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Netflix Polska",
    "senderEmail": "billing@netflix-odnowienie.net",
    "senderExplanation": "Oficjalne wiadomości Netflix pochodzą z domeny netflix.com, a nie netflix-odnowienie.net.",
    "recipient": "ewa.kaczmarek@firma-example.pl",
    "subject": "Problem z płatnością za Twoją subskrypcję",
    "body": "Cześć,\n\nNie udało się pobrać opłaty za kolejny miesiąc. Zaktualizuj dane karty płatniczej, aby nie stracić dostępu do ulubionych filmów i seriali.",
    "receivedAt": "2026-12-17 18:03",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zamiast klikać link w wiadomości, zaloguj się ręcznie w aplikacji lub przeglądarce."
    ],
    "category": "Subskrypcje",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Księgowość - Faktury",
    "senderEmail": "faktury@dostawca-biurowy-24.pl",
    "senderExplanation": "Nieznana domena wysyłająca prośbę o zmianę numeru rachunku bankowego.",
    "recipient": "finanse@firma-example.pl",
    "subject": "Korekta faktury FV/2026/12/084 - zmiana numeru konta",
    "body": "Dzień dobry,\n\nPrzesyłamy skorygowaną fakturę za materiały biurowe za grudzień. W związku ze zmianą banku prosimy o kierowanie przelewów na nowy numer rachunku podany w załączniku.",
    "receivedAt": "2026-12-18 08:45",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Każdą zmianę numeru konta dostawcy weryfikuj telefonicznie pod wcześniej znanym numerem."
    ],
    "category": "Faktury",
    "difficulty": "advanced",
    "active": true
  },
  {
    "senderName": "ZUS - Platforma Usług Elektronicznych",
    "senderEmail": "pue@zus-powiadomienia-pl.info",
    "senderExplanation": "Oficjalna domena ZUS to zus.pl (oraz gov.pl), a nie domena .info z myślnikami.",
    "recipient": "jan.kowalski@firma-example.pl",
    "subject": "Ważne: Zwrot nadpłaty składek ZUS (1 240,50 zł)",
    "body": "Dzień dobry,\n\nW wyniku rocznego rozliczenia na Twoim koncie płatnika stwierdzono nadpłatę w wysokości 1 240,50 zł. Aby zlecić przelew na swoje konto, potwierdź dane w formularzu weryfikacyjnym.\n\nZespół PUE ZUS",
    "receivedAt": "2026-12-18 09:12",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Sprawdź saldo składek bezpośrednio po ręcznym zalogowaniu na pue.zus.pl."
    ],
    "category": "Urzędy",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Google Drive",
    "senderEmail": "share-noreply@docs-udostepnianie.com",
    "senderExplanation": "Wiadomość nie pochodzi z domeny google.com, lecz z podejrzanej domeny zewnętrznej.",
    "recipient": "anna.nowak@firma-example.pl",
    "subject": "Piotr Nowak udostępnił Ci plik: Raport_Finansowy_Q4.xlsx",
    "body": "Cześć,\n\nPiotr Nowak udostępnił Ci poufny dokument do wglądu i komentarza. Link wygaśnie za 24 godziny.\n\nOtwórz dokument w przeglądarce.",
    "receivedAt": "2026-12-17 14:35",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Najedź kursorem na link przed kliknięciem i sprawdź, czy prowadzi do prawdziwej usługi."
    ],
    "category": "IT i konto",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "DHL Express",
    "senderEmail": "dostawa@dhl-odprawa-celna.org",
    "senderExplanation": "DHL używa domeny dhl.com / dhl.pl, a nie domeny .org.",
    "recipient": "tomasz.kaminski@firma-example.pl",
    "subject": "Przesyłka międzynarodowa zatrzymana w urzędzie celnym",
    "body": "Szanowny Kliencie,\n\nTwoja paczka z zagranicy wymaga uiszczenia opłaty celnej w wysokości 12,40 zł przed przekazaniem kurierowi. W przeciwnym razie przesyłka zostanie odesłana.",
    "receivedAt": "2026-12-15 11:20",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zweryfikuj przesyłkę w oficjalnym systemie śledzenia na dhl.com.pl."
    ],
    "category": "Kurierzy",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Dział Rekrutacji - Talent",
    "senderEmail": "rekrutacja@praca-zdalna-oferta24.pl",
    "senderExplanation": "Ogólna, podejrzana domena wysyłająca nierealistyczną ofertę pracy.",
    "recipient": "katarzyna.lewandowska@firma-example.pl",
    "subject": "Propozycja pracy zdalnej: 8 500 zł netto / tydzień (2h dziennie)",
    "body": "Dzień dobry,\n\nOtrzymaliśmy Twoje dane z bazy kandydatów. Szukamy osób do prostego oceniania produktów w sieci. Praca całkowicie zdalna, brak wymaganego doświadczenia. Pobierz załącznik z formularzem zgłoszeniowym.",
    "receivedAt": "2026-12-14 16:40",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Nie otwieraj załączników z archiwów .zip od nieznanych rekruterów."
    ],
    "category": "Rekrutacja",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "mBank Powiadomienia",
    "senderEmail": "info@mbank-aktualizacja-aplikacji.pl",
    "senderExplanation": "Oficjalna domena mBanku to mbank.pl, a nie domena z dopiskiem aktualizacji.",
    "recipient": "adam.wojcik@firma-example.pl",
    "subject": "Wymagana aktualizacja certyfikatu bezpieczeństwa w aplikacji mobilnej",
    "body": "Dzień dobry,\n\nOd jutra stara wersja aplikacji mobilnej przestanie działać. Aby zachować dostęp do bankowości, pobierz nowy certyfikat bezpieczeństwa i potwierdź go logowaniem.",
    "receivedAt": "2026-12-13 08:05",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Nigdy nie instaluj aktualizacji bankowych z linków w wiadomościach e-mail."
    ],
    "category": "Bankowość",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Microsoft Teams",
    "senderEmail": "notifications@teams-voicemail-alert.net",
    "senderExplanation": "Podszywanie się pod powiadomienie z Microsoft Teams z obcej domeny .net.",
    "recipient": "maria.wisniewska@firma-example.pl",
    "subject": "Masz 2 nieodsłuchane wiadomości głosowe (01:24)",
    "body": "Dzień dobry,\n\nKtoś zostawił Ci wiadomość głosową w Microsoft Teams. Kliknij poniżej i zaloguj się swoim kontem służbowym, aby odsłuchać nagranie.",
    "receivedAt": "2026-12-12 13:18",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Sprawdź nieodebrane połączenia i wiadomości bezpośrednio w aplikacji Microsoft Teams."
    ],
    "category": "IT i konto",
    "difficulty": "advanced",
    "active": true
  },
  {
    "senderName": "Urząd Skarbowy - e-Urząd",
    "senderEmail": "wezwanie@podatki-gov-pl.com",
    "senderExplanation": "Domena kończy się na .com zamiast .gov.pl.",
    "recipient": "piotr.zielinski@firma-example.pl",
    "subject": "Pilne wezwanie do wyjaśnienia rozbieżności w PIT",
    "body": "Szanowny Podatniku,\n\nWykryto błąd w deklaracji podatkowej za poprzedni rok. Zapoznaj się z protokołem w załączniku i prześlij korektę w ciągu 48 godzin, aby uniknąć kary finansowej.",
    "receivedAt": "2026-12-11 07:55",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Nigdy nie uruchamiaj makr w dokumentach pobranych z niesprawdzonych źródeł."
    ],
    "category": "Urzędy",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Dział Marketingu - Ankieta",
    "senderEmail": "ankieta@nagroda-swiateczna-firma.pl",
    "senderExplanation": "Zewnętrzna domena wykorzystująca motyw świątecznych bonów pracowniczych.",
    "recipient": "ewa.kaczmarek@firma-example.pl",
    "subject": "Odbierz bon na 500 zł na święta - krótka ankieta dla pracowników",
    "body": "Cześć,\n\nZ okazji zbliżających się świąt przygotowaliśmy bony podarunkowe dla wszystkich pracowników. Wypełnij krótką ankietę (2 minuty) i potwierdź swoje dane logowania do intranetu, aby odebrać kod.",
    "receivedAt": "2026-12-16 12:00",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Informacje o benefitach świątecznych zawsze publikowane są w oficjalnym intranecie firmy."
    ],
    "category": "HR i płace",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Orange Polska",
    "senderEmail": "faktury@orange-platnosci-online.net",
    "senderExplanation": "Oficjalna domena operatora to orange.pl, a nie .net.",
    "recipient": "jan.kowalski@firma-example.pl",
    "subject": "Ostatnie przypomnienie: Nieopłacona faktura za telefon",
    "body": "Dzień dobry,\n\nTwoja faktura nr 2026/12/4419 na kwotę 89,90 zł jest przeterminowana. Jeśli płatność nie zostanie uregulowana dzisiaj, połączenia wychodzące zostaną zablokowane.",
    "receivedAt": "2026-12-14 09:44",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Sprawdź status faktur w aplikacji Mój Orange lub po ręcznym zalogowaniu na orange.pl."
    ],
    "category": "Rachunki",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Anna Nowak (Dyrektor Operacyjny)",
    "senderEmail": "anna.nowak.zarzad@outlook.com",
    "senderExplanation": "Prywatne konto Outlook użyte do podszycia się pod przełożoną (CEO Fraud).",
    "recipient": "jan.kowalski@firma-example.pl",
    "subject": "Karty podarunkowe dla zespołu - poufne",
    "body": "Cześć,\n\nPotrzebuję Twojej pomocy w przygotowaniu niespodzianki dla naszych najlepszych klientów. Kup proszę 5 kart podarunkowych Allegro po 200 zł każda i prześlij mi kody w odpowiedzi. Zwrócę koszty z działu finansów wieczorem. Nie wspominaj nikomu, to ma być niespodzianka.",
    "receivedAt": "2026-12-17 16:50",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Prośby o zakup kart podarunkowych i wysłanie kodów e-mailem to niemal zawsze oszustwo."
    ],
    "category": "CEO Fraud",
    "difficulty": "advanced",
    "active": true
  },
  {
    "senderName": "LinkedIn",
    "senderEmail": "messages-noreply@linkedin-mail-verify.com",
    "senderExplanation": "Domena zewnętrzna podszywająca się pod powiadomienia LinkedIn.",
    "recipient": "anna.nowak@firma-example.pl",
    "subject": "Ważne: Twoje konto zostało tymczasowo ograniczone",
    "body": "Cześć,\n\nWykryliśmy nietypową aktywność na Twoim profilu zawodowym. Zweryfikuj swoją tożsamość w ciągu 24 godzin, w przeciwnym razie Twój profil zostanie trwale usunięty.",
    "receivedAt": "2026-12-10 20:15",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Zaloguj się bezpośrednio na linkedin.com bez klikania linków z wiadomości."
    ],
    "category": "Subskrypcje",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Dział Techniczny - Poczta",
    "senderEmail": "admin@skrzynka-limit-przekroczony.pl",
    "senderExplanation": "Zewnętrzna domena udająca administratora serwera pocztowego.",
    "recipient": "tomasz.kaminski@firma-example.pl",
    "subject": "Uwaga: Twoja skrzynka pocztowa osiągnęła 99% pojemności",
    "body": "Twoja skrzynka jest prawie pełna. Nowe wiadomości mogą zostać odrzucone. Kliknij poniżej, aby bezpłatnie zwiększyć limit pamięci do 50 GB.",
    "receivedAt": "2026-12-09 14:10",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Informacje o pojemności skrzynki sprawdzisz w ustawieniach swojego klienta poczty."
    ],
    "category": "IT i konto",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "OLX Płatności",
    "senderEmail": "pomoc@olx-odbierz-srodki.info",
    "senderExplanation": "Fałszywa domena .info podszywająca się pod system płatności OLX.",
    "recipient": "katarzyna.lewandowska@firma-example.pl",
    "subject": "Ktoś kupił Twój przedmiot! Odbierz pieniądze teraz",
    "body": "Gratulacje! Kupujący opłacił Twoje ogłoszenie i czeka na wysyłkę. Aby otrzymać przelew na swoje konto, kliknij link poniżej i potwierdź dane karty bankowej.",
    "receivedAt": "2026-12-13 21:04",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Do otrzymania przelewu za sprzedany przedmiot nigdy nie trzeba podawać kodu CVV ani daty ważności karty."
    ],
    "category": "Zakupy online",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Logistyka i Magazyn",
    "senderEmail": "awizo@transport-paletowy-eu.com",
    "senderExplanation": "Niezamówiona wiadomość o dostawie z załącznikiem archiwum.",
    "recipient": "ksiegowosc@firma-example.pl",
    "subject": "List przewozowy i faktura za transport nr 9012/PL",
    "body": "Dzień dobry,\n\nW załączniku przesyłamy skan listu przewozowego oraz fakturę VAT za jutrzejszą dostawę paletową. Prosimy o potwierdzenie obecności w magazynie.",
    "receivedAt": "2026-12-15 07:32",
    "links": [],
    "attachments": [],
    "verdict": "suspicious",
    "clues": [],
    "tips": [
      "Nie otwieraj nieoczekiwanych archiwów .rar – mogą zawierać złośliwe oprogramowanie."
    ],
    "category": "Faktury",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Dział IT (Wewnętrzny)",
    "senderEmail": "it-support@firma-example.pl",
    "senderExplanation": "Oficjalna domena firmowa. Wiadomość nie zawiera podejrzanych linków ani prośby o podanie hasła.",
    "recipient": "wszyscy@firma-example.pl",
    "subject": "Planowana przerwa techniczna VPN w sobotę (20:00–22:00)",
    "body": "Cześć,\n\nPrzypominamy, że w najbliższą sobotę w godzinach 20:00–22:00 przeprowadzimy aktualizację zabezpieczeń serwera VPN. W tym czasie dostęp zdalny może być chwilowo niedostępny.\n\nNie musicie podejmować żadnych działań. W razie pytań piszcie na nasz wewnętrzny kanał #it-help.\n\nPozdrawiamy,\nZespół IT",
    "receivedAt": "2026-12-17 10:00",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "Prawdziwe komunikaty IT mają charakter informacyjny i odsyłają do znanych kanałów wewnętrznych."
    ],
    "category": "IT i konto",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Katarzyna Zielińska",
    "senderEmail": "katarzyna.zielinska@firma-example.pl",
    "senderExplanation": "Wiadomość z oficjalnej domeny firmowej od znanej współpracowniczki dotycząca bieżącego projektu.",
    "recipient": "jan.kowalski@firma-example.pl",
    "subject": "Re: Notatka ze spotkania z zespołem projektowym",
    "body": "Cześć Jan,\n\nDzięki za przesłanie podsumowania! Dopisałam dwa komentarze do harmonogramu na styczeń. Spotkamy się w środę o 10:00 w salce B, żeby omówić szczegóły.\n\nDo zobaczenia,\nKasia",
    "receivedAt": "2026-12-16 14:22",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "Warto zwracać uwagę, czy ton i kontekst wiadomości pasują do dotychczasowej komunikacji."
    ],
    "category": "Współpraca",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Dział Kadr (HR)",
    "senderEmail": "hr@firma-example.pl",
    "senderExplanation": "Oficjalny adres działu HR. Wiadomość ma charakter informacyjny i nie wymusza logowania przez link.",
    "recipient": "wszyscy@firma-example.pl",
    "subject": "Przypomnienie: Wnioski urlopowe na przełom roku",
    "body": "Dzień dobry,\n\nProsimy o zaplanowanie i zgłoszenie urlopów na okres świąteczno-noworoczny w naszym standardowym systemie kadrowym do końca przyszłego tygodnia.\n\nPozdrawiamy,\nDział HR",
    "receivedAt": "2026-12-15 09:00",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "Bezpieczne wiadomości z HR nigdy nie proszą o podawanie hasła w zewnętrznym formularzu."
    ],
    "category": "HR i płace",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Biuro Podróży - Rezerwacje",
    "senderEmail": "rezerwacje@firma-example.pl",
    "senderExplanation": "Wiadomość wewnętrzna z potwierdzeniem planowanego wyjazdu służbowego.",
    "recipient": "piotr.zielinski@firma-example.pl",
    "subject": "Potwierdzenie rezerwacji hotelu na konferencję w Krakowie",
    "body": "Cześć Piotr,\n\nTwoja rezerwacja hotelu na konferencję w dniach 14–16 stycznia została potwierdzona. Numer rezerwacji: KRA-2027-0412. Faktura została przekazana bezpośrednio do księgowości.\n\nUdanej podróży!\nZespół Administracji",
    "receivedAt": "2026-12-14 13:45",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "Wiadomości informacyjne bez linków i próśb o dane są z reguły bezpieczne."
    ],
    "category": "Administracja",
    "difficulty": "intermediate",
    "active": true
  },
  {
    "senderName": "Zespół Bezpieczeństwa",
    "senderEmail": "security@firma-example.pl",
    "senderExplanation": "Wewnętrzne powiadomienie o cyklicznym szkoleniu z cyberbezpieczeństwa.",
    "recipient": "wszyscy@firma-example.pl",
    "subject": "Nowy moduł szkoleniowy: Bezpieczna praca zdalna",
    "body": "Cześć,\n\nNa naszej platformie szkoleniowej pojawił się nowy, 15-minutowy moduł poświęcony bezpiecznemu korzystaniu z publicznych sieci Wi-Fi. Możesz go ukończyć w dowolnym momencie do końca stycznia.\n\nPozdrawiamy,\nZespół Bezpieczeństwa",
    "receivedAt": "2026-12-12 09:30",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "W razie wątpliwości zawsze można otworzyć platformę szkoleniową bezpośrednio z zakładek w przeglądarce."
    ],
    "category": "IT i konto",
    "difficulty": "beginner",
    "active": true
  },
  {
    "senderName": "Marek Kowalski",
    "senderEmail": "m.kowalski@firma-example.pl",
    "senderExplanation": "Prawdziwy adres firmowy prezesa (w przeciwieństwie do wcześniejszego przykładu z Gmail).",
    "recipient": "wszyscy@firma-example.pl",
    "subject": "Podsumowanie roku i życzenia świąteczne",
    "body": "Drodzy,\n\nDziękuję całemu zespołowi za ogromne zaangażowanie w 2026 roku. Życzę Wam spokojnych, radosnych świąt oraz dużo odpoczynku w gronie najbliższych.\n\nDo zobaczenia w nowym roku!\nMarek Kowalski",
    "receivedAt": "2026-12-18 11:00",
    "links": [],
    "attachments": [],
    "verdict": "safe",
    "clues": [],
    "tips": [
      "Zawsze porównuj adres nadawcy z oficjalną domeną firmy."
    ],
    "category": "Współpraca",
    "difficulty": "advanced",
    "active": true
  }
];
