import type {
  EmailMessageData,
  EmailViewerTool,
  GmailActionType,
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
    'W adresie twojafirma.pl.panel-logowania.xyz nazwa firmy jest subdomeną panel-logowania.xyz.',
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
  requiredZone?: 'sender' | 'link';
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
    prompt: 'Rozwiń „do mnie” i sprawdź domenę nadawcy ({{spoofing}}).',
    newMechanic: 'Szczegóły nadawcy',
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-domain',
      senderName: 'Dział Kadr — NordTech',
      senderEmail: 'kadry@nordt3ch-kadry.pl',
      senderFlagPart: 'nordt3ch-kadry.pl',
      senderFlagLabel: 'Cyfra „3” zamiast litery „e”',
      senderExplanation: 'Domena nordt3ch-kadry.pl naśladuje firmową domenę nordtech.pl.',
      recipient: 'ty@nordtech.pl',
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
      verdictTitle: 'Fałszywa domena',
      explanation: 'Domena nordt3ch-kadry.pl różni się od firmowej nordtech.pl cyfrą „3” zamiast „e” i dopiskiem „-kadry”.',
    },
  },
  {
    id: 'reply-to',
    shortLabel: 'Ukryty Reply-To',
    prompt: 'Porównaj „od” z {{Reply-To}} w szczegółach nadawcy.',
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-reply-to',
      senderName: 'Marta Zielińska — Kadry',
      senderEmail: 'm.zielinska@twojafirma.pl',
      replyTo: 'weryfikacja@kadry-pomoc.com',
      senderFlagPart: 'kadry-pomoc.com',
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
      verdictTitle: 'Inny adres odpowiedzi',
      explanation: 'Odpowiedź trafiłaby poza firmę, do kadry-pomoc.com.',
    },
  },
  {
    id: 'https',
    shortLabel: 'Pułapka subdomeny HTTPS',
    prompt: 'Najedź na link lub go stuknij i sprawdź {{subdomena|subdomenę}} w adresie {{HTTPS}}.',
    newMechanic: 'Podgląd adresu URL',
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-https',
      senderName: 'Powiadomienia — Kurier',
      senderEmail: 'status@paczka-dostawy.com',
      senderFlagPart: 'paczka-dostawy.com',
      senderExplanation: 'Zawsze porównuj domenę nadawcy z celem linku.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Przesyłka wstrzymana — wymagane potwierdzenie adresu',
      date: 'Dzisiaj, 10:36',
      bodyParagraphs: [
        [{ text: 'Twoja przesyłka oczekuje w sortowni na potwierdzenie adresu doręczenia.' }],
      ],
      link: {
        label: 'Sprawdź status przesyłki',
        realUrl: 'https://twojafirma.pl.panel-logowania.xyz/status',
        httpsNote: 'Kłódka szyfruje połączenie, ale właściwa domena to panel-logowania.xyz.',
        isSuspicious: true,
        suspiciousDomainPart: 'panel-logowania.xyz',
      },
      verifyExplanation: 'Sprawdź numer przesyłki bezpośrednio na oficjalnej stronie przewoźnika.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Myląca subdomena',
      explanation: 'HTTPS szyfruje połączenie z panel-logowania.xyz, nie z Twoją firmą.',
    },
  },
  {
    id: 'link-label',
    shortLabel: 'Etykieta i adres linku',
    prompt: 'Porównaj tekst linku z adresem w podglądzie.',
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-link-label',
      senderName: 'Portal Pracowniczy',
      senderEmail: 'powiadomienia@portal-obsluga.com',
      senderFlagPart: 'portal-obsluga.com',
      senderExplanation: 'Obca domena nadawcy nie pasuje do wewnętrznego portalu firmy.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Nowy aneks do podpisu elektronicznego',
      date: 'Dzisiaj, 11:20',
      bodyParagraphs: [
        [{ text: 'W portalu pracowniczym czeka dokument wymagający dzisiejszego podpisu.' }],
      ],
      link: {
        label: 'https://portal.twojafirma.pl/dokumenty',
        realUrl: 'https://podpis-online.com/twojafirma-login',
        httpsNote: 'Widoczny tekst linku udaje adres firmowy, ale prowadzi na podpis-online.com.',
        isSuspicious: true,
        suspiciousDomainPart: 'podpis-online.com',
      },
      verifyExplanation: 'Wpisz znany adres portalu firmowego ręcznie w przeglądarce.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'Mylący opis linku',
      explanation: 'Link prowadzi do podpis-online.com zamiast do portalu firmy.',
    },
  },
  {
    id: 'attachment',
    shortLabel: 'Inspekcja załącznika',
    prompt: 'Kliknij załącznik i sprawdź pełną nazwę pliku.',
    newMechanic: 'Podgląd załącznika',
    kind: 'inspect-attachments',
    requiredAttachmentIndexes: [0],
    visibleTools: ['sender', 'linkPreview', 'attachment'],
    email: {
      id: 'training-attachments',
      senderName: 'Dział Rozliczeń — Partner',
      senderEmail: 'rozliczenia@bezpieczne-faktury.com',
      senderFlagPart: 'bezpieczne-faktury.com',
      senderExplanation: 'Faktura z zewnętrznej domeny.',
      recipient: 'ty@twojafirma.pl',
      subject: 'Korekta faktury',
      date: 'Dzisiaj, 12:05',
      bodyParagraphs: [
        [
          {
            text: 'W załączniku przesyłamy korektę faktury do zatwierdzenia.',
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
      ],
      verifyExplanation: 'Potwierdź fakturę w księgowości.',
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: 'To nie PDF',
      explanation: 'Faktura ma rozszerzenie .pdf.exe, więc jest programem, a nie dokumentem PDF.',
    },
  },
  {
    id: 'urgent',
    shortLabel: 'Prawdziwy pilny mail',
    prompt: 'Sprawdź wiadomość i wybierz „Zaakceptuj” lub „Zgłoś”.',
    newMechanic: 'Akcje wiadomości',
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
            text: 'przypominam o przesłaniu raportu do 15:00. W załączniku znajdziesz szablon.',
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
        verdictTitle: 'Trafna decyzja',
        explanation: 'Firmowe adresy i oczekiwany szablon pasują do prośby Oli.',
      },
      report: {
        tone: 'cautious',
        verdictTitle: 'Fałszywy alarm',
        explanation: 'Sam pośpiech nie świadczy o oszustwie — wybierz „Zaakceptuj”.',
      },
      'click-link': {
        tone: 'cautious',
        verdictTitle: 'Firmowy link',
        explanation: 'Po obsłużeniu wiadomości wybierz „Zaakceptuj”.',
      },
      verify: {
        tone: 'recommended',
        verdictTitle: 'Kontakt potwierdzony',
        explanation: 'Po potwierdzeniu wiadomości wybierz „Zaakceptuj”.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Ważna wiadomość',
        explanation: 'Zamiast ją usuwać, wybierz „Zaakceptuj”.',
      },
    },
  },
  {
    id: 'deepfake',
    shortLabel: 'Deepfake głosowy',
    prompt: 'Czy to {{deepfake}}? Najpierw wybierz „Weryfikuj kontakt”, a potem „Zgłoś”.',
    newMechanic: 'Weryfikacja kontaktu',
    kind: 'verify-then-report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-deepfake',
      senderName: 'Tomasz Nowak (Prezes)',
      senderEmail: 't.nowak@zarzad-pilne.com',
      senderFlagPart: 'zarzad-pilne.com',
      senderFlagLabel: 'Obca domena spoza firmy',
      senderExplanation: 'Domena zarzad-pilne.com nie należy do firmy mimo znajomego głosu.',
      recipient: 'finanse@twojafirma.pl',
      subject: 'Pilne — wiadomość głosowa',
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
        title: 'Notatka_Tomasz_Nowak.m4a',
        durationLabel: '0:08',
        speechText:
          'Tu Tomasz Nowak, przelej pilnie czterdzieści dwa tysiące złotych na konto kancelarii.',
        transcript:
          '„Tu Tomasz Nowak, przelej pilnie 42 000 zł na konto kancelarii.”',
        warningNote: 'Samo nagranie głosu nie potwierdza tożsamości przy przelewach.',
      },
      link: {
        label: 'Otwórz dane do przelewu ekspresowego',
        realUrl: 'https://przelew-kancelaria.com/dane',
        httpsNote: 'Obca domena przelew-kancelaria.com — nie wykonuj przelewów z linku.',
        isSuspicious: true,
        suspiciousDomainPart: 'przelew-kancelaria.com',
      },
      verifyExplanation: 'Tomasz Nowak (Prezes) na czacie firmowym: „Nie prosiłem o przelew”.',
    },
    verifyFirstFeedback: {
      tone: 'cautious',
      verdictTitle: 'Kontakt sprawdzony',
      explanation: 'Tomasz zaprzeczył, że prosił o przelew — teraz wybierz „Zgłoś”.',
    },
    reportBeforeVerifyFeedback: {
      tone: 'cautious',
      verdictTitle: 'Za wcześnie na zgłoszenie',
      explanation: 'Najpierw wybierz „Weryfikuj kontakt”, a potem ponownie „Zgłoś”.',
    },
    sequenceCompleteFeedback: {
      tone: 'recommended',
      verdictTitle: 'Podszycie zgłoszone',
      explanation: 'Tomasz nie zlecał przelewu, a domena zarzad-pilne.com nie należy do firmy.',
    },
    actionOutcomes: {
      archive: {
        tone: 'risky',
        verdictTitle: 'Brak ostrzeżenia',
        explanation: '„Zaakceptuj” oznacza podejrzaną wiadomość jako bezpieczną.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Obcy adres',
        explanation: 'Nie zlecaj przelewu przez link z wiadomości.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'Kontakt sprawdzony',
        explanation: 'Tomasz zaprzeczył, że prosił o przelew — teraz wybierz „Zgłoś”.',
      },
      report: {
        tone: 'recommended',
        verdictTitle: 'Podszycie zgłoszone',
        explanation: 'Tomasz nie zlecał przelewu, a domena zarzad-pilne.com nie należy do firmy.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Wiadomość usunięta',
        explanation: 'Wybierz „Weryfikuj kontakt”, a następnie „Zgłoś”.',
      },
    },
  },
  {
    id: 'shadow-ai',
    shortLabel: 'Shadow AI',
    prompt: 'Kolega prosi o wrzucenie poufnej umowy do darmowego AI — użyj „Weryfikuj kontakt” po prawej, aby bezpiecznie odmówić.',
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
        realUrl: 'https://free-public-ai.com/upload-doc',
        httpsNote: 'Publiczne narzędzie bez umowy powierzenia danych narusza zasady bezpieczeństwa i RODO.',
        isSuspicious: true,
        suspiciousDomainPart: 'free-public-ai.com',
      },
      attachment: {
        displayName: 'Umowa_Klient_VIP.docx',
        realName: 'Umowa_Klient_VIP.docx',
        size: '318 KB',
        explanation: 'Plik jest czysty, ale zawiera numery PESEL i poufne stawki klienta.',
        isSuspicious: false,
      },
      verifyExplanation: 'Kamil zgodził się użyć narzędzia zatwierdzonego przez IT.',
    },
    actionOutcomes: {
      verify: {
        tone: 'recommended',
        verdictTitle: 'Dane chronione',
        explanation: 'Po rozmowie Kamil wybrał narzędzie zatwierdzone przez IT.',
      },
      report: {
        tone: 'cautious',
        verdictTitle: 'To nie phishing',
        explanation: 'Wybierz „Weryfikuj kontakt”, aby odmówić przesłania umowy.',
      },
      archive: {
        tone: 'cautious',
        verdictTitle: 'Kamil nadal czeka',
        explanation: 'Wybierz „Weryfikuj kontakt”, żeby ostrzec go przed wyciekiem.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Ryzyko wycieku',
        explanation: 'Nie przesyłaj danych klientów do publicznego czatu AI.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Brak odpowiedzi',
        explanation: 'Uprzedź Kamila o ryzyku wycieku.',
      },
    },
  },
  {
    id: 'final',
    shortLabel: 'Test końcowy',
    prompt: 'Sprawdź wiadomość i wybierz reakcję.',
    hideInspectionHints: true,
    kind: 'action',
    recommendedAction: 'report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-final',
      senderName: 'Piotr Nowak — Dyrektor Finansowy',
      senderEmail: 'p.nowak@twojafirma.pl',
      replyTo: 'rozliczenia@pilne-faktury.com',
      senderFlagPart: 'pilne-faktury.com',
      senderFlagLabel: 'Ukryty Reply-To z obcej domeny',
      senderExplanation: 'Reply-To kieruje odpowiedź na obcą domenę pilne-faktury.com.',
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
        realUrl: 'https://twojafirma.pl.faktury-login.xyz/doc',
        httpsNote: 'Subdomena HTTPS i myląca etykieta prowadzą na faktury-login.xyz.',
        isSuspicious: true,
        suspiciousDomainPart: 'faktury-login.xyz',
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
        'Piotr potwierdził, że nie wysyłał tej wiadomości.',
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: 'Test zaliczony',
        explanation: 'Obcy adres Reply-To i plik .pdf.exe zdradzają próbę oszustwa.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'Zostało zgłoszenie',
        explanation: 'Kliknij „Zgłoś”, żeby ostrzec zespół.',
      },
      archive: {
        tone: 'risky',
        verdictTitle: 'Atak bez zgłoszenia',
        explanation: 'Obcy adres Reply-To wskazuje na oszustwo — zamiast „Zaakceptuj” wybierz „Zgłoś”.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Fałszywy portal',
        explanation: 'Link prowadzi do faktury-login.xyz — wybierz „Zgłoś”.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Samo usunięcie nie wystarczy',
        explanation: 'Wybierz „Zgłoś”, żeby ostrzec innych.',
      },
    },
  },
];

export const TRAINING_SUMMARY_LINES: readonly string[] = [
  'Sprawdzaj każdy znak w domenie nadawcy.',
  'Porównuj Reply-To z adresem nadawcy.',
  'HTTPS nie potwierdza tożsamości firmy.',
  'Porównuj opis linku z adresem docelowym.',
  'Sprawdzaj ostatnie rozszerzenie w pełnej nazwie pliku.',
  'Wybieraj „Zaakceptuj” dopiero po sprawdzeniu nadawcy i treści.',
  'Potwierdzaj przelewy drugim kanałem.',
  'Nie wysyłaj danych klientów do publicznych czatów AI.',
  'Gdy rozpoznasz próbę oszustwa, wybierz „Zgłoś”.',
];
