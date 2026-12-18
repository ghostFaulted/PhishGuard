import type {
  EmailMessageData,
  GmailActionType,
  InspectionZone,
} from '@/components/EmailViewer';

export type {
  EmailAttachmentItem,
  EmailBodySegment,
  EmailLinkItem,
  EmailMessageData,
  EmailVoiceNoteItem,
  GmailActionType,
  InspectionZone,
} from '@/components/EmailViewer';

export interface GlossaryEntry {
  id: string;
  term: string;
  shortTag: string;
  definition: string;
  example: string;
}

export interface ActionOutcome {
  tone: 'recommended' | 'cautious' | 'risky';
  verdictTitle: string;
  feedback: string;
}

export interface ScenarioData {
  id: string;
  stepBadge: string;
  title: string;
  theory: string;
  email: EmailMessageData;
  actionOutcomes: Record<GmailActionType, ActionOutcome>;
  redFlagSummary: string[];
}

export interface BusinessRule {
  id: string;
  title: string;
  description: string;
}

export interface IntroExample {
  id: string;
  label: string;
  title: string;
  description: string;
}

export const TRAINING_STEPS = [
  { id: 'intro', label: 'Wprowadzenie' },
  { id: 'tutorial', label: 'Krok 1 · Instruktaż' },
  { id: 'bec', label: 'Krok 2 · Faktura BEC' },
  { id: 'voice', label: 'Krok 3a · Deepfake audio' },
  { id: 'shadow-ai', label: 'Krok 3b · Shadow AI' },
  { id: 'business-rules', label: 'Krok 4 · Zasady' },
  { id: 'summary', label: 'Podsumowanie' },
] as const;

export const INTRO_CONTENT = {
  eyebrow: 'Wprowadzenie',
  title: 'Dlaczego łatwo kliknąć za szybko?',
  theory:
    'Ataki wspierane przez AI mają bezbłędną polszczyznę. Największym ryzykiem nie jest brak wiedzy, lecz pośpiech.',
  reassurance:
    'Bez punktów i presji czasu — ćwiczysz reakcje bezpośrednio w widoku skrzynki.',
  examplesHeading: 'Dwa typowe scenariusze',
  examples: [
    {
      id: 'ex-invoice',
      label: 'Scenariusz 1',
      title: '„Stały dostawca” zmienia konto',
      description:
        'Poprawny mail tuż przed końcem dnia prosi o przelew na nowy rachunek. Jedną zmienioną literę w domenie łatwo przeoczyć.',
    },
    {
      id: 'ex-voice',
      label: 'Scenariusz 2',
      title: 'Pilna notatka głosowa „od szefa”',
      description:
        'Krótki komunikat głosem przełożonego żąda szybkiego przelewu. Zamiast oceniać głos, potwierdź prośbę innym kanałem.',
    },
  ] satisfies IntroExample[],
};

export const GLOSSARY_TERMS: GlossaryEntry[] = [
  {
    id: 'phishing',
    term: 'Phishing',
    shortTag: 'Podszycie',
    definition: 'Wyłudzenie danych lub pieniędzy przez wiadomość udającą zaufany podmiot.',
    example: 'Mail z „pilną dopłatą” i fałszywym logowaniem.',
  },
  {
    id: 'spoofing',
    term: 'Spoofing',
    shortTag: 'Fałszywy adres',
    definition: 'Podrobiona nazwa wyświetlana lub domena z podmienioną literą.',
    example: 'biuro@rachunkow0sc-pl.com zamiast prawdziwej domeny.',
  },
  {
    id: 'bec',
    term: 'BEC',
    shortTag: 'Oszustwo biznesowe',
    definition: 'Podszycie się pod szefa lub dostawcę, by wyłudzić przelew albo zmianę konta.',
    example: 'Mail o nowym numerze rachunku przed płatnością faktury.',
  },
  {
    id: 'deepfake-audio',
    term: 'Deepfake audio',
    shortTag: 'Klon głosu',
    definition: 'Nagranie AI naśladujące głos prawdziwej osoby.',
    example: 'Pilna notatka głosowa „od prezesa” z prośbą o przelew.',
  },
  {
    id: 'shadow-ai',
    term: 'Shadow AI',
    shortTag: 'Publiczne AI',
    definition: 'Wklejanie danych firmowych do niezatwierdzonych, darmowych narzędzi AI.',
    example: 'Wrzucenie umowy klienta z numerem PESEL do publicznego czatu AI.',
  },
  {
    id: 'domena',
    term: 'Domena',
    shortTag: 'Adres po @',
    definition: 'Część adresu po znaku @ — pokazuje, kto naprawdę wysłał wiadomość.',
    example: 'W anna@nordtech.pl domeną jest nordtech.pl.',
  },
  {
    id: '2fa',
    term: '2FA',
    shortTag: 'Podwójna ochrona',
    definition: 'Dodatkowe potwierdzenie logowania obok hasła (aplikacja lub klucz).',
    example: 'Kod z aplikacji na telefonie przy logowaniu do poczty.',
  },
];

export const TUTORIAL_CONTENT = {
  stepBadge: 'Krok 1 · Instruktaż',
  title: 'Jak sprawdzić maila w skrzynce',
  theory:
    'Wykonaj 4 kroki na przykładowej wiadomości. Żadne kliknięcie nie otwiera prawdziwych stron ani plików.',
  unlockedHint: 'Wszystkie 4 elementy sprawdzone. Przejdź do pierwszego ćwiczenia.',
  zoneLabels: {
    sender: 'Szczegóły nadawcy',
    link: 'Podgląd URL',
    attachment: 'Metadane pliku',
    verify: 'Weryfikacja kontaktu',
  } satisfies Record<InspectionZone, string>,
  coachmarks: {
    sender: 'Kliknij „do mnie ▾” pod nazwą nadawcy, aby zobaczyć prawdziwy adres.',
    link: 'Najedź na link w treści maila — prawdziwy adres pojawi się w lewym dolnym rogu.',
    attachment: 'Kliknij kafelek załącznika, aby sprawdzić jego prawdziwe rozszerzenie.',
    verify: 'Kliknij „Weryfikuj kontakt” na prawym pasku narzędzi.',
  } satisfies Record<InspectionZone, string>,
  email: {
    id: 'tutorial-email',
    senderName: 'Dział Rozliczeń — NordTech',
    senderEmail: 'faktury@nordt3ch-rozliczenia.pl',
    senderFlagPart: 'nordt3ch-rozliczenia.pl',
    senderFlagLabel: 'Cyfra „3” zamiast „e” i obca domena',
    senderExplanation:
      'Adres używa cyfry „3” zamiast „e”. Zawsze sprawdzaj domenę po znaku @.',
    recipient: 'biuro@twojafirma.pl',
    subject: 'Przypomnienie o płatności — FV/2026/114',
    date: 'Dzisiaj, 09:14',
    bodyParagraphs: [
      [{ text: 'Dzień dobry,' }],
      [
        {
          text: 'przypominamy o opłaceniu faktury FV/2026/114. W załączniku przesyłamy dokument oraz link do potwierdzenia przelewu.',
        },
      ],
      [{ text: 'Pozdrawiamy, Dział Rozliczeń NordTech' }],
    ],
    link: {
      label: 'Przejdź do panelu płatności NordTech',
      realUrl: 'https://nordt3ch-rozliczenia.secure-pay-login.com/faktura-114',
      httpsNote: 'HTTPS nie oznacza prawdziwej firmy — domena to secure-pay-login.com.',
      isSuspicious: true,
      suspiciousDomainPart: 'secure-pay-login.com',
    },
    attachment: {
      displayName: 'Faktura_FV_2026_114.pdf',
      realName: 'Faktura_FV_2026_114.pdf.exe',
      size: '412 KB',
      explanation: 'Podwójne rozszerzenie .pdf.exe to plik wykonywalny, nie dokument PDF.',
      isSuspicious: true,
    },
    verifyExplanation:
      'Zadzwoń pod znany wcześniej numer firmy lub napisz na służbowym komunikatorze zamiast odpisywać na maila.',
  } satisfies EmailMessageData,
};

export const BEC_SCENARIO: ScenarioData = {
  id: 'scenario-bec',
  stepBadge: 'Krok 2 · Faktura BEC',
  title: 'Zmiana konta od „stałego dostawcy”',
  theory:
    'Sprawdź wiadomość i zareaguj w skrzynce: użyj górnego paska akcji, prawego panelu lub linku w treści.',
  email: {
    id: 'bec-email',
    senderName: 'Marek Kowalczyk — Vektor Druk',
    senderEmail: 'm.kowalczyk@vekt0r-druk.pl',
    senderFlagPart: 'vekt0r-druk.pl',
    senderFlagLabel: 'Cyfra „0” zamiast „o” w domenie',
    senderExplanation:
      'Domena vekt0r-druk.pl ma zero zamiast „o”. Prawdziwy dostawca pisze z vektor-druk.pl.',
    recipient: 'ksiegowosc@twojafirma.pl',
    subject: 'Nowy numer rachunku — faktura za listopad',
    date: 'Dzisiaj, 14:52',
    bodyParagraphs: [
      [{ text: 'Dzień dobry,' }],
      [
        { text: 'w związku ze zmianą banku ' },
        {
          text: 'prosimy o opłacenie dzisiejszej faktury (18 450 zł) na nowy numer rachunku',
          redFlagLabel: 'Nagła zmiana konta przed płatnością',
        },
        { text: '.' },
      ],
      [
        {
          text: 'Prosimy o przelew dziś do 16:30, aby utrzymać termin wysyłki.',
          redFlagLabel: 'Presja czasu',
        },
      ],
      [{ text: 'Pozdrawiam, Marek Kowalczyk' }],
    ],
    link: {
      label: 'Pobierz potwierdzenie nowego rachunku',
      realUrl: 'https://vekt0r-druk.invoice-update.net/iban-2026',
      httpsNote: 'Obca domena invoice-update.net mimo HTTPS.',
      isSuspicious: true,
      suspiciousDomainPart: 'invoice-update.net',
    },
    attachment: {
      displayName: 'Zmiana_konta_Vektor.pdf',
      realName: 'Zmiana_konta_Vektor.pdf',
      size: '184 KB',
      explanation: 'Czysty PDF może wciąż zawierać fałszywy numer konta. Potwierdź zmianę głosowo.',
      isSuspicious: false,
    },
    verifyExplanation:
      'Zadzwoń do Marka pod numer zapisany na starej umowie — w 30 sekund potwierdzisz, że konto się nie zmieniło.',
  },
  actionOutcomes: {
    verify: {
      tone: 'recommended',
      verdictTitle: 'Bardzo dobra reakcja',
      feedback:
        'Potwierdzenie drugim kanałem od razu ujawnia podszycie (domena vekt0r-druk.pl z zerem).',
    },
    report: {
      tone: 'recommended',
      verdictTitle: 'Bezpieczna reakcja',
      feedback:
        'Zgłoszenie phishingu chroni firmę. Warto też uprzedzić dostawcę innym kanałem.',
    },
    delete: {
      tone: 'cautious',
      verdictTitle: 'Bezpieczne dla Ciebie, ale bez ostrzeżenia zespołu',
      feedback:
        'Unikasz straty, lecz lepiej zgłosić phishing lub potwierdzić sprawę z dostawcą.',
    },
    archive: {
      tone: 'risky',
      verdictTitle: 'Ryzyko dla zespołu',
      feedback:
        'Zarchiwizowana wiadomość nie ostrzega IT ani księgowości przed fałszywym numerem konta.',
    },
    'click-link': {
      tone: 'risky',
      verdictTitle: 'Niebezpieczne kliknięcie',
      feedback:
        'Link prowadzi do obcej domeny invoice-update.net. Przed kliknięciem sprawdź adres w lewym dolnym rogu.',
    },
  },
  redFlagSummary: [
    'Domena vekt0r-druk.pl używa zera zamiast „o”.',
    'Nagła zmiana numeru konta i presja „do 16:30”.',
    'Link kieruje na obcą domenę invoice-update.net.',
  ],
};

export const VOICE_SCENARIO: ScenarioData = {
  id: 'scenario-voice',
  stepBadge: 'Krok 3a · Deepfake audio',
  title: 'Pilna notatka głosowa „od prezesa”',
  theory:
    'AI potrafi sklonować głos z krótkiego nagrania. Nie oceniaj głosu ze słuchu — zareaguj w skrzynce.',
  email: {
    id: 'voice-email',
    senderName: 'Anna Nowak (Prezes)',
    senderEmail: 'a.nowak@zarzad-pilne-kontakt.pl',
    senderFlagPart: 'zarzad-pilne-kontakt.pl',
    senderFlagLabel: 'Obca domena spoza firmy',
    senderExplanation:
      'Adres zarzad-pilne-kontakt.pl nie należy do firmy. Znajomy głos ma odwrócić uwagę od nadawcy.',
    recipient: 'finanse@twojafirma.pl',
    subject: 'Pilne — jestem na spotkaniu, posłuchaj',
    date: 'Dzisiaj, 11:08',
    bodyParagraphs: [
      [
        {
          text: 'Wchodzę na spotkanie, nie mogę odebrać. ',
          redFlagLabel: 'Blokowanie oddzwonienia',
        },
        {
          text: 'Odsłuchaj notatkę i puść przelew ekspresowy przed południem.',
          redFlagLabel: 'Pilny przelew poza procedurą',
        },
      ],
      [{ text: 'Dzięki, Anna' }],
    ],
    voiceNote: {
      title: 'Notatka_Anna_Nowak.m4a',
      durationLabel: '0:14',
      speechText:
        'Cześć, tu Anna. Wchodzę na spotkanie i nie mogę odebrać. Opłać pilnie zaliczkę czterdzieści dwa tysiące złotych dla kancelarii, bo przepadnie termin. Numer konta wyślę za chwilę.',
      transcript:
        '„Cześć, tu Anna. Wchodzę na spotkanie i nie mogę odebrać. Opłać pilnie zaliczkę 42 000 zł dla kancelarii, bo przepadnie termin. Numer konta wyślę za chwilę.”',
      warningNote: 'Samo nagranie nie potwierdza tożsamości przy przelewach.',
    },
    verifyExplanation:
      'Napisz do Anny na firmowym komunikatorze lub zadzwoń na znany numer — nawet jeśli nagranie mówi „nie mogę odebrać”.',
  },
  actionOutcomes: {
    verify: {
      tone: 'recommended',
      verdictTitle: 'Wzorowa reakcja',
      feedback:
        'Weryfikacja innym kanałem zawsze wygrywa z klonem głosu AI. Prawdziwy przełożony doceni procedurę.',
    },
    report: {
      tone: 'recommended',
      verdictTitle: 'Bezpieczna i czujna decyzja',
      feedback:
        'Obca domena zarzad-pilne-kontakt.pl i presja na przelew to wyraźny atak. Zgłoszenie chroni cały dział.',
    },
    delete: {
      tone: 'cautious',
      verdictTitle: 'Chronisz siebie, ale warto zgłosić',
      feedback:
        'Warto zgłosić ten mail do IT i uprzedzić prawdziwą Annę o próbie podszycia.',
    },
    archive: {
      tone: 'risky',
      verdictTitle: 'Zagrożenie nie zostało zgłoszone',
      feedback:
        'Odkładanie ataku do archiwum nie ostrzega zespołu finansów przed kolejną próbą.',
    },
    'click-link': {
      tone: 'risky',
      verdictTitle: 'Niebezpieczne działanie',
      feedback: 'Nigdy nie realizuj pilnych poleceń finansowych bez weryfikacji drugim kanałem.',
    },
  },
  redFlagSummary: [
    'Obca domena nadawcy: zarzad-pilne-kontakt.pl.',
    'Zniechęcanie do telefonu („jestem na spotkaniu”).',
    'Pilny przelew 42 000 zł poza standardową procedurą.',
  ],
};

export const SHADOW_AI_SCENARIO: ScenarioData = {
  id: 'scenario-shadow-ai',
  stepBadge: 'Krok 3b · Shadow AI',
  title: 'Poufna umowa i darmowy czat AI',
  theory:
    'Publiczne narzędzia AI mogą zapisywać wklejane dane. Sprawdź prośbę kolegi i wybierz bezpieczną akcję.',
  email: {
    id: 'shadow-ai-email',
    senderName: 'Kamil Wiśniewski (Sprzedaż)',
    senderEmail: 'k.wisniewski@twojafirma.pl',
    senderExplanation:
      'Nadawca jest prawdziwym kolegą z firmy. Ryzykiem jest wyciek danych do publicznego AI.',
    recipient: 'ty@twojafirma.pl',
    subject: 'Szybka prośba — streszczenie umowy przed 15:00',
    date: 'Dzisiaj, 13:45',
    bodyParagraphs: [
      [{ text: 'Hej, mam za 15 minut spotkanie z klientem.' }],
      [
        {
          text: 'Wrzuć załączoną umowę (stawki i numery PESEL) do darmowego czatu AI',
          redFlagLabel: 'Dane wrażliwe w publicznym AI',
        },
        {
          text: ' i wyślij 5 punktów. Nie wymaga logowania!',
          redFlagLabel: 'Niezatwierdzone narzędzie (Shadow AI)',
        },
      ],
      [{ text: 'Dzięki! Kamil' }],
    ],
    link: {
      label: 'Otwórz darmowy generator streszczeń AI',
      realUrl: 'https://free-public-ai-summary.example/upload-doc',
      httpsNote: 'Publiczne narzędzie bez umowy powierzenia danych — ryzyko naruszenia RODO.',
      isSuspicious: true,
      suspiciousDomainPart: 'free-public-ai-summary.example',
    },
    attachment: {
      displayName: 'Umowa_Klient_VIP.docx',
      realName: 'Umowa_Klient_VIP.docx',
      size: '318 KB',
      explanation: 'Plik jest bezpieczny, ale zawiera dane objęte RODO — nie wgrywaj go do publicznego AI.',
      isSuspicious: false,
    },
    verifyExplanation:
      'Skontaktuj się z Kamilem: uprzejmie odmów użycia publicznego AI, streść umowę ręcznie lub zapytaj IT o zatwierdzone narzędzie.',
  },
  actionOutcomes: {
    verify: {
      tone: 'recommended',
      verdictTitle: 'Świetna decyzja',
      feedback:
        'Kontaktujesz się z Kamilem, odmawiasz wrzucenia danych do publicznego AI i chronisz tajemnicę klienta.',
    },
    report: {
      tone: 'cautious',
      verdictTitle: 'Dobry odruch, ale bez blokowania kolegi',
      feedback:
        'Kamil ma prawdziwy adres firmowy — to błąd Shadow AI, nie phishing. Lepiej skontaktować się i wyjaśnić ryzyko.',
    },
    archive: {
      tone: 'cautious',
      verdictTitle: 'Brak wycieku, ale kolega nie zna ryzyka',
      feedback:
        'Nie wysyłasz danych do AI, lecz warto odpowiedzieć Kamilowi, żeby sam nie wkleił umowy.',
    },
    delete: {
      tone: 'cautious',
      verdictTitle: 'Dane bezpieczne, ale warto uprzedzić kolegę',
      feedback:
        'Skontaktuj się z Kamilem i przypomnij zasadę zakazu wgrywania umów do publicznego AI.',
    },
    'click-link': {
      tone: 'risky',
      verdictTitle: 'Ryzyko wycieku danych (Shadow AI)',
      feedback:
        'Wgranie umowy ze stawkami i numerami PESEL do darmowego AI narusza RODO i tajemnicę firmy.',
    },
  },
  redFlagSummary: [
    'Prawdziwy nadawca z firmy, ale prośba grozi wyciekiem danych.',
    'Umowa zawiera numery PESEL i poufne stawki.',
    'Darmowe AI bez logowania nie chroni wklejanych plików.',
  ],
};

export const BUSINESS_RULES_CONTENT = {
  stepBadge: 'Krok 4 · Zasady',
  title: '5 nawyków na co dzień',
  theory: 'Pięć prostych reguł zatrzymuje większość współczesnych ataków.',
  checklistHint: 'Możesz odhaczać zasady podczas czytania:',
  rules: [
    {
      id: 'rule-second-channel',
      title: '1. Drugi kanał przy płatnościach',
      description: 'Zmianę konta i pilne przelewy potwierdzaj pod znanym numerem lub na komunikatorze.',
    },
    {
      id: 'rule-domain',
      title: '2. Domena nadawcy i podgląd URL',
      description: 'Sprawdzaj adres po znaku @ i cel linku. Poprawna polszczyzna i HTTPS nie wystarczą.',
    },
    {
      id: 'rule-shadow-ai',
      title: '3. Brak poufnych danych w publicznym AI',
      description: 'Nie wklejaj umów, faktur ani danych osobowych do niezatwierdzonych narzędzi AI.',
    },
    {
      id: 'rule-2fa',
      title: '4. Menedżer haseł i 2FA',
      description: 'Włącz 2FA w poczcie i bankowości, aby utrudnić przejęcie konta.',
    },
    {
      id: 'rule-calm-urgency',
      title: '5. 30 sekund na weryfikację',
      description: 'Każda pilna prośba może poczekać pół minuty na spokojne sprawdzenie.',
    },
  ] satisfies BusinessRule[],
};

export const SUMMARY_CONTENT = {
  eyebrow: 'Szkolenie ukończone',
  title: 'Masz najważniejsze nawyki.',
  theory: 'Wiesz już, jak sprawdzać nadawcę, linki, załączniki i reagować bez pośpiechu.',
  recapItems: [
    'Sprawdzasz pełną domenę nadawcy i cel linku.',
    'Potwierdzasz zmiany konta i pilne przelewy drugim kanałem.',
    'Chronisz dane klientów przed publicznymi narzędziami AI.',
  ],
  nextCtaLabel: 'Przejdź do Symulacji',
  restartLabel: 'Powtórz szkolenie',
};
