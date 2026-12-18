import type {
  EmailMessageData,
  GmailActionType,
  HighlightTarget,
} from '@/components/EmailViewer';

export type {
  EmailAttachmentItem,
  EmailBodySegment,
  EmailLinkItem,
  EmailMessageData,
  EmailVoiceNoteItem,
  GmailActionType,
  HighlightTarget,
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

export type TrainingStepId = 'sender' | 'link-report' | 'voice' | 'shadow-ai' | 'summary';

export interface TrainingStepMeta {
  id: TrainingStepId;
  label: string;
}

export interface MicroStepExercise {
  id: Exclude<TrainingStepId, 'summary'>;
  stepBadge: string;
  title: string;
  taskInstruction: string;
  taskAfterLinkHover?: string;
  completedBannerText: string;
  targetType: 'sender-zone' | 'link-and-report' | 'verify-action' | 'report-action';
  email: EmailMessageData;
  senderOutcome?: ActionOutcome;
  actionOutcomes?: Record<GmailActionType, ActionOutcome>;
  redFlagSummary: string[];
}

export const TRAINING_STEPS: readonly TrainingStepMeta[] = [
  { id: 'sender', label: 'Krok 1 · Nadawca i domena' },
  { id: 'link-report', label: 'Krok 2 · Podgląd linku i zgłoszenie' },
  { id: 'voice', label: 'Krok 3 · Deepfake głosowy' },
  { id: 'shadow-ai', label: 'Krok 4 · Poufne dane w AI' },
  { id: 'summary', label: 'Krok 5 · Podsumowanie' },
] as const;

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
    example: 'faktury@nordt3ch-rozliczenia.pl zamiast prawdziwej domeny.',
  },
  {
    id: 'domena',
    term: 'Domena',
    shortTag: 'Adres po @',
    definition: 'Część adresu po znaku @ — pokazuje, kto naprawdę wysłał wiadomość.',
    example: 'W anna@nordtech.pl domeną jest nordtech.pl.',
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
];

export const TRAINING_EXERCISES: Record<
  Exclude<TrainingStepId, 'summary'>,
  MicroStepExercise
> = {
  sender: {
    id: 'sender',
    stepBadge: 'Krok 1 z 5 · Nadawca i domena',
    title: 'Sprawdź prawdziwy adres nadawcy',
    taskInstruction:
      'Zadanie: Kliknij przycisk „do mnie ▾” przy nadawcy, aby odkryć prawdziwy adres.',
    completedBannerText:
      'Zadanie wykonane — odkryłeś fałszywą domenę nadawcy. Przejdź do kolejnego kroku.',
    targetType: 'sender-zone',
    email: {
      id: 'step-1-sender-email',
      senderName: 'Dział Rozliczeń — NordTech',
      senderEmail: 'faktury@nordt3ch-rozliczenia.pl',
      senderFlagPart: 'nordt3ch-rozliczenia.pl',
      senderExplanation:
        'Domena używa cyfry „3” zamiast litery „e”. Zawsze sprawdzaj adres po znaku @.',
      recipient: 'biuro@twojafirma.pl',
      subject: 'Przypomnienie o płatności — FV/2026/114',
      date: 'Dzisiaj, 09:14',
      bodyParagraphs: [
        [{ text: 'Dzień dobry,' }],
        [
          {
            text: 'przypominamy o opłaceniu faktury FV/2026/114 do końca dzisiejszego dnia.',
            redFlagLabel: 'Presja czasu',
          },
        ],
        [{ text: 'Pozdrawiamy, Dział Rozliczeń NordTech' }],
      ],
      verifyExplanation:
        'Zadzwoń pod znany wcześniej numer firmy zamiast odpisywać na podejrzanego maila.',
    },
    senderOutcome: {
      tone: 'recommended',
      verdictTitle: 'Prawdziwy adres odkryty',
      feedback:
        'Nadawca podszywa się pod NordTech, używając fałszywej domeny z cyfrą „3” zamiast „e”.',
    },
    redFlagSummary: [
      'Nazwę wyświetlaną łatwo podrobić — kluczowa jest domena po znaku @.',
      'Kliknięcie „do mnie ▾” od razu ujawnia fałszywy adres nordt3ch-rozliczenia.pl.',
    ],
  },

  'link-report': {
    id: 'link-report',
    stepBadge: 'Krok 2 z 5 · Podgląd linku i zgłoszenie',
    title: 'Podejrzyj adres linku i zgłoś phishing',
    taskInstruction:
      'Zadanie: Najedź na link w treści maila, aby sprawdzić prawdziwy adres na dolnym pasku, a potem kliknij „Zgłoś phishing”.',
    taskAfterLinkHover:
      'Zadanie: Na dolnym pasku widać obcą domenę — kliknij „Zgłoś phishing” na górnym pasku.',
    completedBannerText:
      'Zadanie wykonane — sprawdziłeś adres linku i zgłosiłeś phishing.',
    targetType: 'link-and-report',
    email: {
      id: 'step-2-link-email',
      senderName: 'Marek Kowalczyk — Vektor Druk',
      senderEmail: 'm.kowalczyk@vekt0r-druk.pl',
      senderFlagPart: 'vekt0r-druk.pl',
      senderExplanation:
        'Domena vekt0r-druk.pl ma cyfrę „0” zamiast litery „o”.',
      recipient: 'ksiegowosc@twojafirma.pl',
      subject: 'Nowy numer rachunku — faktura za listopad',
      date: 'Dzisiaj, 14:52',
      bodyParagraphs: [
        [{ text: 'Dzień dobry,' }],
        [
          {
            text: 'prosimy o pilne opłacenie faktury na nowy numer rachunku przed 16:30.',
            redFlagLabel: 'Nagła zmiana konta i presja czasu',
          },
        ],
        [{ text: 'Pozdrawiam, Marek Kowalczyk' }],
      ],
      link: {
        label: 'Pobierz potwierdzenie nowego rachunku',
        realUrl: 'https://vekt0r-druk.invoice-update.net/iban-2026',
        httpsNote: 'Obca domena invoice-update.net — samo HTTPS nie gwarantuje bezpieczeństwa.',
        isSuspicious: true,
        suspiciousDomainPart: 'invoice-update.net',
      },
      verifyExplanation:
        'Zmianę numeru konta zawsze potwierdzaj pod znanym numerem telefonu dostawcy.',
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: 'Bezpieczna reakcja',
        feedback:
          'Zgłoszenie phishingu blokuje fałszywą wiadomość i ostrzega cały zespół.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'To fałszywy link',
        feedback:
          'Link prowadzi do obcej domeny invoice-update.net — kliknij „Zgłoś phishing” na górnym pasku.',
      },
      archive: {
        tone: 'cautious',
        verdictTitle: 'Lepiej zgłosić phishing',
        feedback:
          'Archiwizacja nie ostrzega zespołu — kliknij „Zgłoś phishing” na górnym pasku.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Lepiej zgłosić phishing',
        feedback:
          'Usunięcie chroni tylko Ciebie — kliknij „Zgłoś phishing” na górnym pasku.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'W tym kroku zgłoś phishing',
        feedback:
          'Link kieruje na obcą domenę, więc kliknij „Zgłoś phishing” na górnym pasku.',
      },
    },
    redFlagSummary: [
      'Podgląd na dolnym pasku ujawnia obcą domenę invoice-update.net.',
      'Przycisk „Zgłoś phishing” pozwala szybko zablokować atak dla całej firmy.',
    ],
  },

  voice: {
    id: 'voice',
    stepBadge: 'Krok 3 z 5 · Deepfake głosowy i drugi kanał',
    title: 'Zweryfikuj pilną notatkę głosową innym kanałem',
    taskInstruction:
      'Zadanie: Przeczytaj transkrypcję lub odsłuchaj nagranie, a następnie kliknij „Weryfikuj kontakt” po prawej stronie.',
    completedBannerText:
      'Zadanie wykonane — zweryfikowałeś prośbę głosową innym kanałem.',
    targetType: 'verify-action',
    email: {
      id: 'step-3-voice-email',
      senderName: 'Anna Nowak (Prezes)',
      senderEmail: 'a.nowak@zarzad-pilne-kontakt.pl',
      senderFlagPart: 'zarzad-pilne-kontakt.pl',
      senderExplanation:
        'Adres zarzad-pilne-kontakt.pl nie należy do firmy — znany głos ma uśpić czujność.',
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
        'Napisz do Anny na służbowym komunikatorze lub zadzwoń na zapisany wcześniej numer — nawet jeśli nagranie mówi „nie mogę odebrać”.',
    },
    actionOutcomes: {
      verify: {
        tone: 'recommended',
        verdictTitle: 'Wzorowa reakcja',
        feedback:
          'Potwierdzenie drugim kanałem natychmiast demaskuje klon głosu AI.',
      },
      report: {
        tone: 'cautious',
        verdictTitle: 'W tym kroku przećwicz weryfikację',
        feedback:
          'Kliknij „Weryfikuj kontakt” na prawym pasku, aby sprawdzić bezpieczny sposób potwierdzenia.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'W tym kroku przećwicz weryfikację',
        feedback:
          'Kliknij „Weryfikuj kontakt” na prawym pasku, aby potwierdzić prośbę innym kanałem.',
      },
      archive: {
        tone: 'risky',
        verdictTitle: 'Nie odkładaj podejrzanego przelewu',
        feedback:
          'Kliknij „Weryfikuj kontakt” na prawym pasku, aby potwierdzić polecenie innym kanałem.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Najpierw zweryfikuj kontakt',
        feedback:
          'Kliknij „Weryfikuj kontakt” na prawym pasku, zanim wykonasz jakąkolwiek czynność.',
      },
    },
    redFlagSummary: [
      'AI potrafi sklonować głos — samo nagranie nigdy nie potwierdza przelewu.',
      'Potwierdzaj pilne prośby telefonicznie na znany numer lub na komunikatorze firmowym.',
    ],
  },

  'shadow-ai': {
    id: 'shadow-ai',
    stepBadge: 'Krok 4 z 5 · Poufne dane w AI (Shadow AI)',
    title: 'Chroń poufną umowę przed publicznym AI',
    taskInstruction:
      'Zadanie: Przeczytaj prośbę o wrzucenie umowy do darmowego AI i kliknij „Zgłoś phishing” na górnym pasku.',
    completedBannerText:
      'Zadanie wykonane — uchroniłeś poufne dane przed wyciekiem do publicznego AI.',
    targetType: 'report-action',
    email: {
      id: 'step-4-shadow-ai-email',
      senderName: 'Kamil Wiśniewski (Sprzedaż)',
      senderEmail: 'k.wisniewski@twojafirma.pl',
      senderExplanation:
        'Nawet jeśli mail pochodzi z firmy, wgrywanie danych klientów do darmowego AI grozi wyciekiem.',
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
          { text: ' i podeślij krótkie podsumowanie. Nie wymaga logowania!' },
        ],
        [{ text: 'Dzięki! Kamil' }],
      ],
      link: {
        label: 'Otwórz darmowy generator streszczeń AI',
        realUrl: 'https://free-public-ai-summary.example/upload-doc',
        httpsNote: 'Publiczne narzędzie bez ochrony danych — ryzyko naruszenia RODO.',
        isSuspicious: true,
        suspiciousDomainPart: 'free-public-ai-summary.example',
      },
      attachment: {
        displayName: 'Umowa_Klient_VIP.docx',
        realName: 'Umowa_Klient_VIP.docx',
        size: '318 KB',
        explanation:
          'Plik zawiera poufne stawki i numery PESEL — nie wgrywaj go do publicznych narzędzi AI.',
        isSuspicious: false,
      },
      verifyExplanation:
        'Odmów użycia publicznego AI i skorzystaj wyłącznie z narzędzi zatwierdzonych przez IT.',
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: 'Dane klienta bezpieczne',
        feedback:
          'Zgłoszenie blokuje ryzyko wycieku umowy z numerami PESEL do niezatwierdzonego AI.',
      },
      'click-link': {
        tone: 'risky',
        verdictTitle: 'Ryzyko wycieku danych',
        feedback:
          'Darmowe AI może zapisać wklejoną umowę — kliknij „Zgłoś phishing” na górnym pasku.',
      },
      archive: {
        tone: 'cautious',
        verdictTitle: 'Zgłoś ryzykowną prośbę',
        feedback:
          'Kliknij „Zgłoś phishing” na górnym pasku, aby oznaczyć niebezpieczne narzędzie.',
      },
      delete: {
        tone: 'cautious',
        verdictTitle: 'Zgłoś ryzykowną prośbę',
        feedback:
          'Kliknij „Zgłoś phishing” na górnym pasku, aby ostrzec zespół przed publicznym AI.',
      },
      verify: {
        tone: 'cautious',
        verdictTitle: 'W tym kroku zgłoś wiadomość',
        feedback:
          'Kliknij „Zgłoś phishing” na górnym pasku, aby zakończyć to ćwiczenie.',
      },
    },
    redFlagSummary: [
      'Umowy ze stawkami i numerami PESEL nie mogą trafiać do publicznych czatów AI.',
      'Darmowe narzędzia bez logowania nie gwarantują poufności wklejanych plików.',
    ],
  },
};

export const SUMMARY_CONTENT = {
  eyebrow: 'Krok 5 z 5 · Podsumowanie szkolenia',
  title: 'Podsumowanie szkolenia',
  theory: 'Przećwiczyłeś cztery kluczowe czynności, które chronią skrzynkę na co dzień.',
  recapItems: [
    'Sprawdzaj prawdziwy adres nadawcy przyciskiem „do mnie ▾”.',
    'Podglądaj docelowy adres linku na dolnym pasku przed kliknięciem.',
    'Potwierdzaj pilne prośby głosowe drugim kanałem („Weryfikuj kontakt”).',
    'Nie wgrywaj poufnych umów do publicznego AI i zgłaszaj ryzykowne prośby.',
  ],
  nextCtaLabel: 'Przejdź do Symulacji',
  restartLabel: 'Powtórz szkolenie',
};

export function getHighlightTargetForStep(
  exercise: MicroStepExercise,
  linkInspected: boolean,
  stepCompleted: boolean,
): HighlightTarget | null {
  if (stepCompleted) return null;
  switch (exercise.targetType) {
    case 'sender-zone':
      return 'sender';
    case 'link-and-report':
      return linkInspected ? 'report' : 'link';
    case 'verify-action':
      return 'verify';
    case 'report-action':
      return 'report';
  }
}
