import { tr } from "../lib/i18n";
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
    tr("Podszywanie się pod nazwę lub domenę zaufanego nadawcy, często przez podmianę jednej litery."),
  'Reply-To':
    tr("Ukryty adres odpowiedzi — kliknięcie „Odpowiedz” wysyła wiadomość do oszusta zamiast do nadawcy."),
  HTTPS:
    tr("Szyfruje połączenie ze stroną, ale nie potwierdza, że witryna należy do prawdziwej firmy."),
  subdomena:
    tr("W adresie twojafirma.pl.panel-logowania.xyz nazwa firmy jest subdomeną panel-logowania.xyz."),
  deepfake:
    tr("Nagranie głosu lub wideo wygenerowane przez AI, naśladujące prawdziwą osobę."),
  'Shadow AI':
    tr("Wklejanie poufnych danych firmowych do darmowych, niezatwierdzonych narzędzi AI."),
  phishing:
    tr("Wiadomość udająca zaufany podmiot, aby wyłudzić dane, przelew lub uruchomić złośliwy plik."),
};

export interface TrainingFeedback {
  tone: 'recommended' | 'cautious' | 'risky';
  verdictTitle: string;
  explanation: string;
}

export type TrainingDecision = Extract<GmailActionType, 'archive' | 'report'>;

export interface TrainingStep {
  id: string;
  shortLabel: string;
  prompt: string;
  newMechanic?: string;
  hideInspectionHints?: boolean;
  email: EmailMessageData;
  visibleTools: readonly EmailViewerTool[];
  visibleActions?: readonly TrainingDecision[];
  kind: 'inspect-zone' | 'inspect-attachments' | 'action';
  requiredZone?: 'sender' | 'link';
  requiredAttachmentIndexes?: readonly number[];
  recommendedAction?: TrainingDecision;
  inspectionFeedback?: TrainingFeedback;
  actionOutcomes?: Record<TrainingDecision, TrainingFeedback>;
}

export const TRAINING_STEPS: readonly TrainingStep[] = [
  {
    id: 'domain',
    shortLabel: tr("Spoofing domeny"),
    prompt: tr("Rozwiń „do mnie” i sprawdź domenę nadawcy ({{spoofing}})."),
    newMechanic: tr("Szczegóły nadawcy"),
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-domain',
      senderName: tr("Dział Kadr — NordTech"),
      senderEmail: 'kadry@nordt3ch-kadry.pl',
      senderFlagPart: 'nordt3ch-kadry.pl',
      senderFlagLabel: tr("Cyfra „3” zamiast litery „e”"),
      senderExplanation: tr("Domena nordt3ch-kadry.pl naśladuje firmową domenę nordtech.pl."),
      recipient: 'ty@nordtech.pl',
      subject: tr("Aktualizacja danych pracowniczych"),
      date: tr("Dzisiaj, 09:14"),
      bodyParagraphs: [
        [{ text: tr("Dzień dobry,") }],
        [
          {
            text: tr("prosimy o pilne potwierdzenie aktualnych danych kontaktowych przed końcem dnia."),
          },
        ],
        [{ text: tr("Pozdrawiamy, Dział Kadr NordTech") }],
      ],
      verifyExplanation: tr("Kadry przez telefon: Nie prosiliśmy o aktualizację danych."),
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: tr("Fałszywa domena"),
      explanation: tr("Domena nordt3ch-kadry.pl różni się od firmowej nordtech.pl cyfrą „3” zamiast „e” i dopiskiem „-kadry”."),
    },
  },
  {
    id: 'reply-to',
    shortLabel: tr("Ukryty Reply-To"),
    prompt: tr("Porównaj „od” z {{Reply-To}} w szczegółach nadawcy."),
    kind: 'inspect-zone',
    requiredZone: 'sender',
    visibleTools: ['sender'],
    email: {
      id: 'training-reply-to',
      senderName: tr("Marta Zielińska — Kadry"),
      senderEmail: 'm.zielinska@twojafirma.pl',
      replyTo: 'weryfikacja@kadry-pomoc.com',
      senderFlagPart: 'kadry-pomoc.com',
      senderFlagLabel: tr("Odpowiedź trafia na obcą domenę"),
      senderExplanation: tr("Pole „od” wygląda poprawnie, ale Reply-To kieruje odpowiedź poza firmę."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Potwierdzenie numeru rachunku do wypłaty"),
      date: tr("Dzisiaj, 10:02"),
      bodyParagraphs: [
        [{ text: tr("Cześć,") }],
        [
          {
            text: tr("odpisz na tę wiadomość z potwierdzeniem numeru konta do przelewu wynagrodzenia."),
          },
        ],
        [{ text: tr("Dzięki, Marta") }],
      ],
      verifyExplanation: tr("Marta na czacie firmowym: Nie prosiłam o numer konta."),
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: tr("Inny adres odpowiedzi"),
      explanation: tr("Odpowiedź trafiłaby poza firmę, do kadry-pomoc.com."),
    },
  },
  {
    id: 'https',
    shortLabel: tr("Pułapka subdomeny HTTPS"),
    prompt: tr("Najedź na link lub go stuknij i sprawdź {{subdomena|subdomenę}} w adresie {{HTTPS}}."),
    newMechanic: tr("Podgląd adresu URL"),
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-https',
      senderName: tr("Powiadomienia — Kurier"),
      senderEmail: 'status@paczka-dostawy.com',
      senderFlagPart: 'paczka-dostawy.com',
      senderExplanation: tr("Zawsze porównuj domenę nadawcy z celem linku."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Przesyłka wstrzymana — wymagane potwierdzenie adresu"),
      date: tr("Dzisiaj, 10:36"),
      bodyParagraphs: [
        [{ text: tr("Twoja przesyłka oczekuje w sortowni na potwierdzenie adresu doręczenia.") }],
      ],
      link: {
        label: tr("Sprawdź status przesyłki"),
        realUrl: 'https://twojafirma.pl.panel-logowania.xyz/status',
        httpsNote: tr("Kłódka szyfruje połączenie, ale właściwa domena to panel-logowania.xyz."),
        isSuspicious: true,
        suspiciousDomainPart: 'panel-logowania.xyz',
      },
      verifyExplanation: tr("Przewoźnik przez telefon: Nie mamy przesyłki na ten adres."),
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: tr("Myląca subdomena"),
      explanation: tr("HTTPS szyfruje połączenie z panel-logowania.xyz, nie z Twoją firmą."),
    },
  },
  {
    id: 'link-label',
    shortLabel: tr("Etykieta i adres linku"),
    prompt: tr("Porównaj tekst linku z adresem w podglądzie."),
    kind: 'inspect-zone',
    requiredZone: 'link',
    visibleTools: ['sender', 'linkPreview'],
    email: {
      id: 'training-link-label',
      senderName: tr("Portal Pracowniczy"),
      senderEmail: 'powiadomienia@portal-obsluga.com',
      senderFlagPart: 'portal-obsluga.com',
      senderExplanation: tr("Obca domena nadawcy nie pasuje do wewnętrznego portalu firmy."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Nowy aneks do podpisu elektronicznego"),
      date: tr("Dzisiaj, 11:20"),
      bodyParagraphs: [
        [{ text: tr("W portalu pracowniczym czeka dokument wymagający dzisiejszego podpisu.") }],
      ],
      link: {
        label: 'https://portal.twojafirma.pl/dokumenty',
        realUrl: 'https://podpis-online.com/twojafirma-login',
        httpsNote: tr("Widoczny tekst linku udaje adres firmowy, ale prowadzi na podpis-online.com."),
        isSuspicious: true,
        suspiciousDomainPart: 'podpis-online.com',
      },
      verifyExplanation: tr("Kadry na czacie firmowym: Nie wysyłaliśmy aneksu."),
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: tr("Mylący opis linku"),
      explanation: tr("Link prowadzi do podpis-online.com zamiast do portalu firmy."),
    },
  },
  {
    id: 'attachment',
    shortLabel: tr("Inspekcja załącznika"),
    prompt: tr("Kliknij załącznik i sprawdź rozszerzenie pliku."),
    newMechanic: tr("Podgląd załącznika"),
    kind: 'inspect-attachments',
    requiredAttachmentIndexes: [0],
    visibleTools: ['sender', 'linkPreview', 'attachment'],
    email: {
      id: 'training-attachments',
      senderName: tr("Dział Rozliczeń — Partner"),
      senderEmail: 'rozliczenia@bezpieczne-faktury.com',
      senderFlagPart: 'bezpieczne-faktury.com',
      senderExplanation: tr("Faktura z zewnętrznej domeny."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Korekta faktury"),
      date: tr("Dzisiaj, 12:05"),
      bodyParagraphs: [
        [
          {
            text: tr("W załączniku przesyłamy korektę faktury do zatwierdzenia."),
          },
        ],
      ],
      attachments: [
        {
          displayName: 'Faktura_FV_2026_114.pdf',
          realName: 'Faktura_FV_2026_114.pdf.exe',
          size: '412 KB',
          explanation: tr("Prawdziwe rozszerzenie: .pdf.exe (program wykonywalny)"),
          isSuspicious: true,
          flagPart: '.pdf.exe',
        },
      ],
      verifyExplanation: tr("Księgowość przez telefon: Nie oczekujemy korekty faktury."),
    },
    inspectionFeedback: {
      tone: 'recommended',
      verdictTitle: tr("To nie PDF"),
      explanation: tr("Faktura ma rozszerzenie .pdf.exe, więc jest programem, a nie dokumentem PDF."),
    },
  },
  {
    id: 'urgent',
    shortLabel: tr("Prawdziwy pilny mail"),
    prompt: tr("Sprawdź wiadomość i wybierz „Zaakceptuj” lub „Zgłoś”."),
    newMechanic: tr("Akcje wiadomości"),
    kind: 'action',
    recommendedAction: 'archive',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-urgent',
      senderName: tr("Ola Kowalska — Operacje"),
      senderEmail: 'o.kowalska@twojafirma.pl',
      senderExplanation: tr("Prawdziwy firmowy adres @twojafirma.pl bez podmienionych znaków i bez obcego Reply-To."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Przypomnienie: raport miesięczny dziś do 15:00"),
      date: tr("Dzisiaj, 12:32"),
      bodyParagraphs: [
        [{ text: tr("Cześć,") }],
        [
          {
            text: tr("przypominam o przesłaniu raportu do 15:00. W załączniku znajdziesz szablon."),
          },
        ],
        [{ text: tr("Dzięki, Ola") }],
      ],
      link: {
        label: tr("Panel raportów TwojejFirmy"),
        realUrl: 'https://raporty.twojafirma.pl/miesieczny',
        httpsNote: tr("Domena należy do twojafirma.pl (w szkoleniu link nie otwiera strony)."),
        isSuspicious: false,
      },
      attachment: {
        displayName: 'Szablon_raportu.pdf',
        realName: 'Szablon_raportu.pdf',
        size: '84 KB',
        explanation: tr("Rozszerzenie: .pdf (dokument)"),
        isSuspicious: false,
      },
      verifyExplanation: tr("Ola na czacie firmowym: Wysłałam szablon raportu na dziś do 15:00."),
    },
    actionOutcomes: {
      archive: {
        tone: 'recommended',
        verdictTitle: tr("Trafna decyzja"),
        explanation: tr("Firmowe adresy i oczekiwany szablon pasują do prośby Oli."),
      },
      report: {
        tone: 'cautious',
        verdictTitle: tr("Fałszywy alarm"),
        explanation: tr("Sam pośpiech nie świadczy o oszustwie — wybierz „Zaakceptuj”."),
      },
    },
  },
  {
    id: 'deepfake',
    shortLabel: tr("Deepfake głosowy"),
    prompt: tr("Czy to {{deepfake}}? Przeczytaj transkrypcję i wybierz reakcję."),
    newMechanic: tr("Weryfikacja kontaktu"),
    kind: 'action',
    recommendedAction: 'report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-deepfake',
      senderName: tr("Tomasz Nowak (Prezes)"),
      senderEmail: 't.nowak@zarzad-pilne.com',
      senderFlagPart: 'zarzad-pilne.com',
      senderFlagLabel: tr("Obca domena spoza firmy"),
      senderExplanation: tr("Domena zarzad-pilne.com nie należy do firmy mimo znajomego głosu."),
      recipient: 'finanse@twojafirma.pl',
      subject: tr("Pilne — wiadomość głosowa"),
      date: tr("Dzisiaj, 13:08"),
      bodyParagraphs: [
        [
          {
            text: tr("Wchodzę na spotkanie i nie mogę odebrać. "),
            redFlagLabel: tr("Blokowanie oddzwonienia"),
          },
          {
            text: tr("Sprawdź notatkę i zleć przelew ekspresowy przed 14:00."),
            redFlagLabel: tr("Pilny przelew poza procedurą"),
          },
        ],
      ],
      voiceNote: {
        title: 'Notatka_Tomasz_Nowak.m4a',
        durationLabel: '0:14',
        transcript:
          tr("„Tu Tomasz Nowak, przelej pilnie 42 000 zł na konto kancelarii.”"),
      },
      link: {
        label: tr("Otwórz dane do przelewu ekspresowego"),
        realUrl: 'https://przelew-kancelaria.com/dane',
        httpsNote: tr("Obca domena przelew-kancelaria.com — nie wykonuj przelewów z linku."),
        isSuspicious: true,
        suspiciousDomainPart: 'przelew-kancelaria.com',
      },
      verifyExplanation: tr("Tomasz na czacie firmowym: Nic takiego nie wysyłałem."),
    },
    actionOutcomes: {
      archive: {
        tone: 'risky',
        verdictTitle: tr("Brak ostrzeżenia"),
        explanation: tr("„Zaakceptuj” oznacza podejrzaną wiadomość jako bezpieczną."),
      },
      report: {
        tone: 'recommended',
        verdictTitle: tr("Podszycie zgłoszone"),
        explanation: tr("Tomasz nie zlecał przelewu, a domena zarzad-pilne.com nie należy do firmy."),
      },
    },
  },
  {
    id: 'shadow-ai',
    shortLabel: 'Shadow AI',
    prompt: tr("Kolega prosi o wrzucenie umowy z PESEL do darmowego AI — sprawdź treść i wybierz reakcję."),
    kind: 'action',
    recommendedAction: 'report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-shadow-ai',
      senderName: tr("Kamil Wiśniewski (Sprzedaż)"),
      senderEmail: 'k.wisniewski@twojafirma.pl',
      senderExplanation: tr("To prawdziwy kolega z firmy — zagrożeniem jest wyciek danych klienta do publicznego AI."),
      recipient: 'ty@twojafirma.pl',
      subject: tr("Szybka prośba — streszczenie umowy klienta przed 15:00"),
      date: tr("Dzisiaj, 14:02"),
      bodyParagraphs: [
        [{ text: tr("Hej, mam za kwadrans spotkanie z klientem.") }],
        [
          {
            text: tr("Wrzuć załączoną umowę (stawki i numery PESEL) do darmowego czatu AI bez logowania i odeślij 5 punktów."),
            redFlagLabel: tr("Poufne dane w publicznym AI"),
          },
        ],
        [{ text: tr("Dzięki! Kamil") }],
      ],
      link: {
        label: tr("Otwórz darmowy generator streszczeń AI"),
        realUrl: 'https://free-public-ai.com/upload-doc',
        httpsNote: tr("Publiczne narzędzie bez umowy powierzenia danych narusza zasady bezpieczeństwa i RODO."),
        isSuspicious: true,
        suspiciousDomainPart: 'free-public-ai.com',
      },
      attachment: {
        displayName: 'Umowa_Klient_VIP.docx',
        realName: 'Umowa_Klient_VIP.docx',
        size: '318 KB',
        explanation: tr("Rozszerzenie: .docx (dokument)"),
        isSuspicious: false,
      },
      verifyExplanation: tr("Kamil na czacie firmowym: Tak, to ja prosiłem o streszczenie umowy w darmowym czacie AI."),
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: tr("Incydent bezpieczeństwa zgłoszony"),
        explanation: tr("Mimo że Kamil jest prawdziwym kolegą, wgranie umowy z PESEL do darmowego AI grozi wyciekiem danych — taką prośbę należy odrzucić i zgłosić."),
      },
      archive: {
        tone: 'risky',
        verdictTitle: tr("Ryzyko wycieku danych"),
        explanation: tr("Umowa zawiera numery PESEL. Wybierz „Zgłoś”, żeby ostrzec zespół przed ujawnieniem danych."),
      },
    },
  },
  {
    id: 'final',
    shortLabel: tr("Test końcowy"),
    prompt: tr("Sprawdź wiadomość i wybierz reakcję."),
    hideInspectionHints: true,
    kind: 'action',
    recommendedAction: 'report',
    visibleTools: ['sender', 'linkPreview', 'attachment', 'actions', 'verification'],
    visibleActions: ['archive', 'report'],
    email: {
      id: 'training-final',
      senderName: tr("Piotr Nowak — Dyrektor Finansowy"),
      senderEmail: 'p.nowak@twojafirma.pl',
      replyTo: 'rozliczenia@pilne-faktury.com',
      senderFlagPart: 'pilne-faktury.com',
      senderFlagLabel: tr("Ukryty Reply-To z obcej domeny"),
      senderExplanation: tr("Reply-To kieruje odpowiedź na obcą domenę pilne-faktury.com."),
      recipient: 'ksiegowosc@twojafirma.pl',
      subject: tr("Pilna faktura do zatwierdzenia przed 16:00"),
      date: tr("Dzisiaj, 15:11"),
      bodyParagraphs: [
        [
          {
            text: tr("Zatwierdź dzisiejszy przelew przed 16:00 — jestem poza zasięgiem, więc nie dzwoń."),
            redFlagLabel: tr("Presja czasu i blokowanie kontaktu"),
          },
        ],
        [{ text: tr("Dokumenty czekają w portalu oraz w załączniku poniżej.") }],
      ],
      link: {
        label: 'https://portal.twojafirma.pl/faktury/maj',
        realUrl: 'https://twojafirma.pl.faktury-login.xyz/doc',
        httpsNote: tr("Subdomena HTTPS i myląca etykieta prowadzą na faktury-login.xyz."),
        isSuspicious: true,
        suspiciousDomainPart: 'faktury-login.xyz',
      },
      attachments: [
        {
          displayName: 'Faktura_maj_2026.pdf',
          realName: 'Faktura_maj_2026.pdf.exe',
          size: '428 KB',
          explanation: tr("Prawdziwe rozszerzenie: .pdf.exe (program wykonywalny)"),
          isSuspicious: true,
          flagPart: '.pdf.exe',
        },
      ],
      verifyExplanation: tr("Piotr przez telefon: Nie wysyłałem tej faktury."),
    },
    actionOutcomes: {
      report: {
        tone: 'recommended',
        verdictTitle: tr("Test zaliczony"),
        explanation: tr("Obcy adres Reply-To i plik .pdf.exe zdradzają próbę oszustwa."),
      },
      archive: {
        tone: 'risky',
        verdictTitle: tr("Atak bez zgłoszenia"),
        explanation: tr("Obcy adres Reply-To wskazuje na oszustwo — zamiast „Zaakceptuj” wybierz „Zgłoś”."),
      },
    },
  },
];

export const TRAINING_SUMMARY_LINES: readonly string[] = [
  tr("Sprawdzaj każdy znak w domenie nadawcy."),
  tr("Porównuj Reply-To z adresem nadawcy."),
  tr("HTTPS nie potwierdza tożsamości firmy."),
  tr("Porównuj opis linku z adresem docelowym."),
  tr("Sprawdzaj ostatnie rozszerzenie w pełnej nazwie pliku."),
  tr("Wybieraj „Zaakceptuj” dopiero po sprawdzeniu nadawcy i treści."),
  tr("Potwierdzaj przelewy drugim kanałem."),
  tr("Nie wysyłaj danych klientów do publicznych czatów AI."),
  tr("Gdy rozpoznasz próbę oszustwa, wybierz „Zgłoś”."),
];
