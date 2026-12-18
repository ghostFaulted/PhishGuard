import type {
  EmailMessageData,
  EmailViewerTool,
  GmailActionType,
  InspectionZone,
} from '@/components/EmailViewer';

export type {
  EmailAttachmentItem,
  EmailBodySegment,
  EmailLinkItem,
  EmailMessageData,
  EmailViewerTool,
  EmailVoiceNoteItem,
  GmailActionType,
  InspectionZone,
} from '@/components/EmailViewer';

export const TERM_DEFINITIONS: Record<string, string> = {
  spoofing:
    'Podszywanie się pod nazwę lub domenę zaufanego nadawcy, często przez podmianę jednej litery.',
  'Reply-To':
    'Ukryty adres odpowiedzi — kliknięcie „Odpowiedz” wysyła wiadomość do oszusta zamiast do nadawcy.',
  HTTPS:
    'Szyfruje połączenie ze stroną, ale nie potwierdza, że witryna należy do prawdziwej firmy.',
  subdomena:
    'Przedrostek przed właściwą domeną — np. firma.pl.oszust.invalid należy do oszust.invalid.',
  makra:
    'Automatyczne skrypty w plikach Office (np. .xlsm), które potrafią uruchomić złośliwy kod.',
  deepfake:
    'Nagranie głosu lub wideo wygenerowane przez AI, naśladujące prawdziwą osobę.',
  'Shadow AI':
    'Wklejanie poufnych danych firmowych do darmowych, niezatwierdzonych narzędzi AI.',
  phishing:
    'Wiadomość udająca zaufany podmiot, aby wyłudzić dane, przelew lub uruchomić złośliwy plik.',
};

export interface TrainingFeedback {
  tone: 'recommended' | 'cautious' | 'risky';
  verdictTitle: string;
  explanation: string;
  rule: string;
}

export interface TrainingStep {
  id: string;
  shortLabel: string;
  prompt: string;
  newMechanic?: string;
  hideInspectionHints?: boolean;
  email: EmailMessageData;
  visibleTools: readonly EmailViewerTool[];
  visibleActions?: readonly GmailActionType[];
  kind: 'inspect-zone' | 'inspect-attachments' | 'action' | 'verify-then-report';
  requiredZone?: InspectionZone;
  requiredAttachmentIndexes?: readonly number[];
  recommendedAction?: GmailActionType;
  inspectionFeedback?: TrainingFeedback;
  actionOutcomes?: Record<GmailActionType, TrainingFeedback>;
  verifyFirstFeedback?: TrainingFeedback;
  reportBeforeVerifyFeedback?: TrainingFeedback;
  sequenceCompleteFeedback?: TrainingFeedback;
}

export const TRAINING_STEPS: readonly TrainingStep[] = [
  {
    id: 'domain',
    shortLabel: 'Spoofing domeny',
    prompt: 'Rozwiń „do mnie” i sprawdź, czy adres nie stosuje {{spoofing|spoofingu}} domeny.',
    newMechanic: 'Nowe narzędzie: szczegóły nadawcy',
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-domain',
      senderName: 'Dział Kadr — NordTech',
      senderEmail: 'kadry@nordt3ch-kadry.invalid',
      senderFlagPart: 'nordt3ch-kadry.invalid',
      senderFlagLabel: 'Cyfra „3” zamiast litery „e”',
      senderExplanation: 'Domena używa cyfry „3” zamiast „e” — to typowa podmiana znaku.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Aktualizacja danych pracowniczych',
      date: 'Dzisiaj, 09:14',
      bodyParagraphs: [
        [{ text: 'Dzień dobry,' }],
        [
          {
            text: 'prosimy o pilne potwierdzenie aktualnych danych kontaktowych przed końcem dnia.',
          },
        ],
        [{ text: 'Pozdrawiamy, Dział Kadr NordTech' }],
      ],
      verifyExplanation: 'Potwierdź wiadomość bezpośrednio w dziale kadr.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Podrobiona domena wykryta',
      explanation:
        'Adres nordt3ch-kadry.invalid podmienia literę „e” na cyfrę „3”, aby podszyć się pod firmę.',
      rule: 'Zawsze sprawdzaj pełną domenę nadawcy po znaku @.',
    },
  },
  {
    id: 'reply-to',
    shortLabel: 'Ukryty Reply-To',
    prompt: 'Rozwiń szczegóły nadawcy i porównaj pole „od” z ukrytym adresem {{Reply-To}}.',
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-reply-to',
      senderName: 'Marta Zielińska — Kadry',
      senderEmail: 'm.zielinska@twojafirma.pl',
      replyTo: 'weryfikacja@kadry-pomoc.invalid',
      senderFlagPart: 'kadry-pomoc.invalid',
      senderFlagLabel: 'Odpowiedź trafia na obcą domenę',
      senderExplanation: 'Pole „od” wygląda poprawnie, ale Reply-To kieruje odpowiedź poza firmę.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Potwierdzenie numeru rachunku do wypłaty',
      date: 'Dzisiaj, 10:02',
      bodyParagraphs: [
        [{ text: 'Cześć,' }],
        [
          {
            text: 'odpisz na tę wiadomość z potwierdzeniem numeru konta do przelewu wynagrodzenia.',
          },
        ],
        [{ text: 'Dzięki, Marta' }],
      ],
      verifyExplanation: 'Zamiast odpisywać na maila, napisz do Marty na firmowym komunikatorze.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Ukryty adres odpowiedzi wykryty',
      explanation:
        'Pole „od” należy do firmy, lecz Twoja odpowiedź trafiłaby na obcą domenę kadry-pomoc.invalid.',
      rule: 'Zanim odeślesz dane, sprawdź, czy Reply-To zgadza się z adresem nadawcy.',
    },
  },
  {
    id: 'https',
    shortLabel: 'Pułapka subdomeny HTTPS',
    prompt: 'Najedź lub stuknij link i znajdź {{subdomena|subdomenę}} mimo kłódki {{HTTPS}}.',
    newMechanic: 'Nowe narzędzie: podgląd adresu URL',
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-https',
      senderName: 'Powiadomienia — Kurier',
      senderEmail: 'status@paczka-dostawy.invalid',
      senderFlagPart: 'paczka-dostawy.invalid',
      senderExplanation: 'Zawsze porównuj domenę nadawcy z celem linku.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Przesyłka wstrzymana — wymagane potwierdzenie adresu',
      date: 'Dzisiaj, 10:36',
      bodyParagraphs: [
        [{ text: 'Twoja przesyłka oczekuje w sortowni na potwierdzenie adresu doręczenia.' }],
      ],
      link: {
        label: 'Sprawdź status przesyłki',
        realUrl: 'https://twojafirma.pl.panel-logowania.invalid/status',
        httpsNote: 'Kłódka szyfruje połączenie, ale właściwa domena to panel-logowania.invalid.',
        isSuspicious: true,
        suspiciousDomainPart: 'panel-logowania.invalid',
      },
      verifyExplanation: 'Sprawdź numer przesyłki bezpośrednio na oficjalnej stronie przewoźnika.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Pułapka subdomeny HTTPS rozbrojona',
      explanation:
        'Kłódka szyfruje tylko połączenie, a właściwa domena przed ukośnikiem to panel-logowania.invalid.',
      rule: 'Czytaj adres od końca — prawdziwa domena stoi tuż przed pierwszym znakiem „/”.',
    },
  },
  {
    id: 'link-label',
    shortLabel: 'Etykieta i adres linku',
    prompt: 'Podejrzyj cel linku i porównaj go z jego etykietą w treści wiadomości.',
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-link-label',
      senderName: 'Portal Pracowniczy',
      senderEmail: 'powiadomienia@portal-obsluga.invalid',
      senderFlagPart: 'portal-obsluga.invalid',
      senderExplanation: 'Obca domena nadawcy nie pasuje do wewnętrznego portalu firmy.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Nowy aneks do podpisu elektronicznego',
      date: 'Dzisiaj, 11:20',
      bodyParagraphs: [
        [{ text: 'W portalu pracowniczym czeka dokument wymagający dzisiejszego podpisu.' }],
      ],
      link: {
        label: 'https://portal.twojafirma.pl/dokumenty',
        realUrl: 'https://podpis-online.invalid/twojafirma-login',
        httpsNote: 'Widoczny tekst linku udaje adres firmowy, ale prowadzi na podpis-online.invalid.',
        isSuspicious: true,
        suspiciousDomainPart: 'podpis-online.invalid',
      },
      verifyExplanation: 'Wpisz znany adres portalu firmowego ręcznie w przeglądarce.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Niezgodność etykiety z adresem',
      explanation:
        'Etykieta wygląda jak firmowy URL, ale prawdziwy cel prowadzi do obcej domeny podpis-online.invalid.',
      rule: 'Nigdy nie ufaj samemu opisowi linku — zawsze porównuj go z dolnym podglądem adresu.',
    },
  },
  {
    id: 'attachment',
    shortLabel: 'Inspekcja załączników',
    prompt: 'Kliknij oba załączniki, aby sprawdzić podwójne rozszerzenie i plik z {{makra|makrami}}.',
    newMechanic: 'Nowe narzędzie: inspekcja załączników',
    kind: 'inspect-attachments',
    requiredAttachmentIndexes: [0, 1],
    visibleTools: ['sender', 'linkPreview', 'attachment'],
    email: {
      id: 'training-attachments',
      senderName: 'Dział Rozliczeń — Partner',
      senderEmail: 'rozliczenia@partner-faktury.invalid',
      senderFlagPart: 'partner-faktury.invalid',
      senderExplanation: 'Nieoczekiwana wiadomość z zewnętrznej domeny z plikami do uruchomienia.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Korekta faktury i zestawienie płatności',
      date: 'Dzisiaj, 12:05',
      bodyParagraphs: [
        [
          {
            text: 'W załączniku przesyłamy fakturę oraz arkusz rozliczeniowy — otwórz oba pliki przed końcem dnia.',
          },
        ],
      ],
      attachments: [
        {
          displayName: 'Faktura_FV_2026_114.pdf',
          realName: 'Faktura_FV_2026_114.pdf.exe',
          size: '412 KB',
          explanation: 'Podwójne rozszerzenie .pdf.exe to program wykonywalny, nie dokument PDF.',
          isSuspicious: true,
          flagPart: '.pdf.exe',
        },
        {
          displayName: 'Zestawienie_platnosci.xlsm',
          realName: 'Zestawienie_platnosci.xlsm',
          size: '96 KB',
          explanation: 'Arkusz .xlsm obsługuje makra, które mogą uruchomić złośliwy kod.',
          isSuspicious: true,
          flagPart: '.xlsm',
        },
      ],
      verifyExplanation: 'Nie otwieraj podejrzanych załączników i potwierdź wysyłkę z księgowością.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Oba groźne załączniki sprawdzone',
      explanation:
        'Plik .pdf.exe uruchamia program zamiast faktury, a arkusz .xlsm może zawierać złośliwe makra.',
      rule: 'Zawsze sprawdzaj pełne rozszerzenie pliku i nie włączaj makr z nieoczekiwanych maili.',
    },
  },
  {
    id: 'urgent',
    shortLabel: 'Prawdziwy pilny mail',
    prompt: 'Sprawdź szczegóły pilnego maila z firmy i wybierz bezpieczną akcję na górnym pasku.',
    newMechanic: 'Nowe narzędzie: akcje wiadomości',
    kind: 'action',
    recommendedAction: 'archive',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-urgent',
      senderName: 'Ola Kowalska — Operacje',
      senderEmail: 'o.kowalska@twojafirma.pl',
      senderExplanation: 'Prawdziwy firmowy adres @twojafirma.pl bez podmienionych znaków i bez obcego Reply-To.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Przypomnienie: raport miesięczny dziś do 15:00',
      date: 'Dzisiaj, 12:32',
      bodyParagraphs: [
        [{ text: 'Cześć,' }],
        [
          {
            text: 'przypominam o wrzuceniu miesięcznego raportu do naszego panelu do 15:00. Nie potrzebujesz tu żadnego hasła — w załączniku jest sam szablon PDF.',
          },
        ],
        [{ text: 'Dzięki, Ola' }],
      ],
      link: {
        label: 'Panel raportów TwojejFirmy',
        realUrl: 'https://raporty.twojafirma.pl/miesieczny',
        httpsNote: 'Domena należy do twojafirma.pl (w szkoleniu link nie otwiera strony).',
        isSuspicious: false,
      },
      attachment: {
        displayName: 'Szablon_raportu.pdf',
        realName: 'Szablon_raportu.pdf',
        size: '84 KB',
        explanation: 'Zwykły plik PDF bez podwójnego rozszerzenia i bez makr.',
        isSuspicious: false,
      },
      verifyExplanation: 'To autentyczna wiadomość wewnętrzna z prawdziwej domeny firmowej.',
    },
    actionOutcomes: {
      archive: {
        tone: 'recommended',
        verdictTitle: 'Bezpieczna i trafna reakcja',
        explanation:
          'Nadawca, domena linku i czysty PDF są autentyczne, więc archiwizacja po obsłudze nie wywołuje fałszywego alarmu.',
        rule: 'Pilny ton nie oznacza automatycznie phishingu — najpierw sprawdź domenę, link i plik.',
      },
      report: {
        tone: 'cautious',
        verdictTitle: 'To był fałszywy alarm',
        explanation:
          'Wiadomość pochodzi z prawdziwej domeny @twojafirma.pl i ma czysty PDF — wybierz „Archiwizuj”, aby zaliczyć ten krok.',
        rule: 'Sprawdź faktyczne sygnały zagrożenia, zanim zgłosisz pilny mail jako phishing.',
      },
      'click-link': {
        tone: 'cautious',
        verdictTitle: 'Link sprawdzony bezpiecznie',
        explanation:
          'Adres należy do twojafirma.pl (w szkoleniu strony się nie otwierają) — wybierz teraz „Archiwizuj” na górnym pasku.',
        rule: 'Nawet w prawdziwym mailu najpierw sprawdź podgląd adresu, a potem zdecyduj o akcji.',
      },
      verify: {
        tone: 'recommended',
        verdictTitle: 'Ostrożna reakcja',
        explanation: 'Potwierdzenie nie zaszkodzi, a na górnym pasku wybierz „Archiwizuj”.',
        rule: 'Sprawdzaj domenę i załącznik, zanim uznasz pilny mail za atak.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Wybierz akcję z paska',
        explanation: 'Wybierz „Archiwizuj” dla prawdziwej wiadomości firmowej.',
        rule: 'Prawdziwe pilne maile obsługuj bez zgłaszania fałszywego alarmu.',
      },
    },
  },
  {
    id: 'deepfake',
    shortLabel: 'Deepfake głosowy',
    prompt: 'Potwierdź nagranie {{deepfake}} drugim kanałem, a następnie zgłoś {{phishing}}.',
    newMechanic: 'Nowe narzędzie: weryfikacja kontaktu',
    kind: 'verify-then-report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-deepfake',
      senderName: 'Anna Nowak (Prezes)',
      senderEmail: 'a.nowak@zarzad-pilne.invalid',
      senderFlagPart: 'zarzad-pilne.invalid',
      senderFlagLabel: 'Obca domena spoza firmy',
      senderExplanation: 'Domena zarzad-pilne.invalid nie należy do firmy mimo znajomego głosu.',
      recipient: 'finanse@twojafirma.pl',
      subject: 'Pilne — jestem na spotkaniu, posłuchaj nagrania',
      date: 'Dzisiaj, 13:08',
      bodyParagraphs: [
        [
          {
            text: 'Wchodzę na spotkanie i nie mogę odebrać. ',
            redFlagLabel: 'Blokowanie oddzwonienia',
          },
          {
            text: 'Odsłuchaj notatkę i puść przelew ekspresowy przed 14:00.',
            redFlagLabel: 'Pilny przelew poza procedurą',
          },
        ],
      ],
      voiceNote: {
        title: 'Notatka_Anna_Nowak.m4a',
        durationLabel: '0:14',
        speechText:
          'Cześć, tu Anna. Wchodzę na spotkanie i nie mogę odebrać. Opłać pilnie zaliczkę czterdzieści dwa tysiące złotych dla kancelarii, bo przepadnie termin.',
        transcript:
          '„Cześć, tu Anna. Wchodzę na spotkanie i nie mogę odebrać. Opłać pilnie zaliczkę 42 000 zł dla kancelarii, bo przepadnie termin.”',
        warningNote: 'Samo nagranie głosu nie potwierdza tożsamości przy przelewach.',
      },
      link: {
        label: 'Otwórz dane do przelewu ekspresowego',
        realUrl: 'https://przelew-kancelaria.invalid/dane',
        httpsNote: 'Obca domena przelew-kancelaria.invalid — nie wykonuj przelewów z linku.',
        isSuspicious: true,
        suspiciousDomainPart: 'przelew-kancelaria.invalid',
      },
      verifyExplanation:
        'Prawdziwa Anna potwierdziła na firmowym komunikatorze, że nie wysyłała żadnego nagrania ani prośby o przelew.',
    },
    verifyFirstFeedback: {
      tone: 'cautious',
      verdictTitle: 'Krok 1 z 2: potwierdzono podszycie',
      explanation:
        'Drugi kanał potwierdził próbę oszustwa — teraz kliknij „Zgłoś phishing” na górnym pasku.',
      rule: 'Po wykryciu podszycia zawsze zgłoś wiadomość, aby ostrzec cały zespół.',
    },
    reportBeforeVerifyFeedback: {
      tone: 'cautious',
      verdictTitle: 'Najpierw zweryfikuj drugim kanałem',
      explanation:
        'Kliknij „Weryfikuj kontakt” po prawej stronie, aby potwierdzić podszycie, a potem zgłoś phishing.',
      rule: 'Przy podejrzeniu deepfake’u najpierw potwierdź sprawę drugim kanałem, potem zgłoś atak.',
    },
    sequenceCompleteFeedback: {
      tone: 'recommended',
      verdictTitle: 'Wzorowa sekwencja obrony',
      explanation:
        'Weryfikacja drugim kanałem ujawniła klon głosu AI, a zgłoszenie chroni cały dział finansów.',
      rule: 'Nie ufaj głosowi przy przelewach — zawsze potwierdź drugim kanałem i zgłoś atak.',
    },
    actionOutcomes: {
      archive: {
        tone: 'risky',
        verdictTitle: 'Archiwizacja nie zatrzymuje ataku',
        explanation:
          'Zarchiwizowanie maila nie ostrzega zespołu — użyj „Weryfikuj kontakt”, a potem „Zgłoś phishing”.',
        rule: 'Przy podejrzeniu deepfake’u potwierdź sprawę drugim kanałem i zgłoś próbę ataku.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Niebezpieczny link z obcej domeny',
        explanation:
          'Link kieruje do przelew-kancelaria.invalid — najpierw użyj „Weryfikuj kontakt”, a potem „Zgłoś phishing”.',
        rule: 'Nigdy nie realizuj pilnych poleceń finansowych z linku bez weryfikacji drugim kanałem.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'Krok 1 z 2: potwierdzono podszycie',
        explanation:
          'Drugi kanał potwierdził próbę oszustwa — teraz kliknij „Zgłoś phishing” na górnym pasku.',
        rule: 'Po wykryciu podszycia zawsze zgłoś wiadomość, aby ostrzec cały zespół.',
      },
      report: {
        tone: 'recommended',
        verdictTitle: 'Wzorowa sekwencja obrony',
        explanation:
          'Weryfikacja drugim kanałem ujawniła klon głosu AI, a zgłoszenie chroni cały dział finansów.',
        rule: 'Nie ufaj głosowi przy przelewach — zawsze potwierdź drugim kanałem i zgłoś atak.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Najpierw zweryfikuj i zgłoś',
        explanation: 'Użyj „Weryfikuj kontakt”, a potem „Zgłoś phishing”.',
        rule: 'Potwierdzaj pilne prośby drugim kanałem i zgłaszaj podszycia.',
      },
    },
  },
  {
    id: 'shadow-ai',
    shortLabel: 'Shadow AI',
    prompt: 'Kolega prosi o użycie {{Shadow AI}} na umowie klienta — wybierz bezpieczną reakcję.',
    kind: 'action',
    recommendedAction: 'verify',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-shadow-ai',
      senderName: 'Kamil Wiśniewski (Sprzedaż)',
      senderEmail: 'k.wisniewski@twojafirma.pl',
      senderExplanation: 'To prawdziwy kolega z firmy — zagrożeniem jest wyciek danych klienta do publicznego AI.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Szybka prośba — streszczenie umowy klienta przed 15:00',
      date: 'Dzisiaj, 14:02',
      bodyParagraphs: [
        [{ text: 'Hej, mam za kwadrans spotkanie z klientem.' }],
        [
          {
            text: 'Wrzuć załączoną umowę (stawki i numery PESEL) do darmowego czatu AI bez logowania i odeślij 5 punktów.',
            redFlagLabel: 'Poufne dane w publicznym AI',
          },
        ],
        [{ text: 'Dzięki! Kamil' }],
      ],
      link: {
        label: 'Otwórz darmowy generator streszczeń AI',
        realUrl: 'https://free-public-ai.invalid/upload-doc',
        httpsNote: 'Publiczne narzędzie bez umowy powierzenia danych narusza zasady bezpieczeństwa i RODO.',
        isSuspicious: true,
        suspiciousDomainPart: 'free-public-ai.invalid',
      },
      attachment: {
        displayName: 'Umowa_Klient_VIP.docx',
        realName: 'Umowa_Klient_VIP.docx',
        size: '318 KB',
        explanation: 'Plik jest czysty, ale zawiera numery PESEL i poufne stawki klienta.',
        isSuspicious: false,
      },
      verifyExplanation:
        'Skontaktowałeś się z Kamilem: uprzejmie odmawiasz użycia publicznego AI i wskazujesz zatwierdzone narzędzie IT.',
    },
    actionOutcomes: {
      verify: {
        tone: 'recommended',
        verdictTitle: 'Chronisz dane i edukujesz kolegę',
        explanation:
          'Prawdziwy kolega nie jest oszustem, więc bezpośredni kontakt i odmowa użycia publicznego AI zatrzymują wyciek danych.',
        rule: 'Nigdy nie wklejaj umów, faktur ani numerów PESEL do niezatwierdzonych narzędzi AI.',
      },
      report: {
        tone: 'cautious',
        verdictTitle: 'To błąd Shadow AI, nie phishing',
        explanation:
          'Kamil pisze z prawdziwego konta firmowego — użyj „Weryfikuj kontakt”, aby bezpośrednio odmówić i uprzedzić go przed wyciekiem.',
        rule: 'Przy prośbie kolegi o Shadow AI odmów bezpośrednio i wskaż narzędzie zatwierdzone przez IT.',
      },
      archive: {
        tone: 'cautious',
        verdictTitle: 'Kolega wciąż może wysłać dane',
        explanation:
          'Samo zarchiwizowanie nie ostrzega Kamila — kliknij „Weryfikuj kontakt”, aby bezpiecznie odmówić.',
        rule: 'Reaguj na prośby o Shadow AI, zanim poufne dane trafią do publicznego narzędzia.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Ryzyko wycieku danych (Shadow AI)',
        explanation:
          'Wgranie umowy z numerami PESEL do darmowego AI grozi naruszeniem RODO — wybierz „Weryfikuj kontakt”.',
        rule: 'Poufne dokumenty przetwarzaj wyłącznie w narzędziach zatwierdzonych przez firmę.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Uprzedź kolegę bezpośrednio',
        explanation: 'Użyj „Weryfikuj kontakt”, aby odmówić wysłania umowy do publicznego AI.',
        rule: 'Nie wklejaj danych klientów do darmowych czatów AI.',
      },
    },
  },
  {
    id: 'final',
    shortLabel: 'Test końcowy',
    prompt: 'Sprawdź wiadomość samodzielnie i wybierz właściwą reakcję.',
    hideInspectionHints: true,
    kind: 'action',
    recommendedAction: 'report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-final',
      senderName: 'Piotr Nowak — Dyrektor Finansowy',
      senderEmail: 'p.nowak@twojafirma.pl',
      replyTo: 'rozliczenia@pilne-faktury.invalid',
      senderFlagPart: 'pilne-faktury.invalid',
      senderFlagLabel: 'Ukryty Reply-To z obcej domeny',
      senderExplanation: 'Reply-To kieruje odpowiedź na obcą domenę pilne-faktury.invalid.',
      recipient: 'ksiegowosc@twojafirma.pl',
      subject: 'Pilna faktura do zatwierdzenia przed 16:00',
      date: 'Dzisiaj, 15:11',
      bodyParagraphs: [
        [
          {
            text: 'Zatwierdź dzisiejszy przelew przed 16:00 — jestem poza zasięgiem, więc nie dzwoń.',
            redFlagLabel: 'Presja czasu i blokowanie kontaktu',
          },
        ],
        [{ text: 'Dokumenty czekają w portalu oraz w załączniku poniżej.' }],
      ],
      link: {
        label: 'https://portal.twojafirma.pl/faktury/maj',
        realUrl: 'https://twojafirma.pl.faktury-login.invalid/doc',
        httpsNote: 'Subdomena HTTPS i myląca etykieta prowadzą na faktury-login.invalid.',
        isSuspicious: true,
        suspiciousDomainPart: 'faktury-login.invalid',
      },
      attachments: [
        {
          displayName: 'Faktura_maj_2026.pdf',
          realName: 'Faktura_maj_2026.pdf.exe',
          size: '428 KB',
          explanation: 'Podwójne rozszerzenie .pdf.exe ukrywa program wykonywalny.',
          isSuspicious: true,
          flagPart: '.pdf.exe',
        },
      ],
      verifyExplanation:
        'Piotr nie wysyłał tej wiadomości — wszystkie ślady wskazują na wielowektorowy atak phishingowy.',
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: 'Test końcowy zaliczony',
        explanation:
          'Wiadomość łączy obcy Reply-To, mylącą subdomenę HTTPS i plik .pdf.exe, więc zgłoszenie zatrzymuje atak.',
        rule: 'Gdy kilka sygnałów ostrzegawczych pojawia się razem, nie klikaj i od razu zgłoś phishing.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'Dobry odruch — dokończ zgłoszeniem',
        explanation:
          'Weryfikacja potwierdziła oszustwo; kliknij teraz „Zgłoś phishing”, aby zaliczyć test końcowy.',
        rule: 'Po wykryciu wielowektorowego ataku zgłoś wiadomość, aby zabezpieczyć całą organizację.',
      },
      archive: {
        tone: 'risky',
        verdictTitle: 'Zagrożenie pozostało niezgłoszone',
        explanation:
          'Ta wiadomość zawiera kilka wyraźnych pułapek — sprawdź szczegóły nadawcy, linku i pliku, a potem zgłoś phishing.',
        rule: 'Nie odkładaj wielowektorowego phishingu do archiwum — zgłoś go działowi IT.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Niebezpieczne kliknięcie linku',
        explanation:
          'Adres prowadzi do obcej domeny faktury-login.invalid — zgłoś tę wiadomość jako phishing.',
        rule: 'Zawsze porównuj podgląd URL, szczegóły nadawcy i pełne rozszerzenie załącznika przed reakcją.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Zgłoś ten atak',
        explanation: 'Przy tylu sygnałach phishingu użyj przycisku „Zgłoś phishing”.',
        rule: 'Zgłoszenie phishingu chroni pozostałych pracowników przed tym samym atakiem.',
      },
    },
  },
];

export const TRAINING_SUMMARY_LINES: readonly string[] = [
  'Spoofing domeny — sprawdzasz cały adres nadawcy po znaku @.',
  'Ukryty Reply-To — porównujesz adres odpowiedzi z nadawcą.',
  'Pułapka subdomeny HTTPS — czytasz właściwą domenę przed pierwszym ukośnikiem.',
  'Etykieta linku — zawsze porównujesz tekst linku z dolnym podglądem URL.',
  'Załączniki — wykrywasz podwójne rozszerzenia (.pdf.exe) oraz pliki z makrami (.xlsm).',
  'Prawdziwy pilny mail — odróżniasz autentyczną wiadomość od phishingu bez fałszywych alarmów.',
  'Deepfake głosowy — potwierdzasz pilne przelewy drugim kanałem i zgłaszasz podszycie.',
  'Shadow AI — nie wgrywasz umów ani danych osobowych do publicznych narzędzi AI.',
  'Wielowektorowy atak — łączysz wszystkie sygnały i od razu zgłaszasz phishing.',
];
