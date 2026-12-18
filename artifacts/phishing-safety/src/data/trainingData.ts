import type { EmailMessageData, InspectionZone } from '@/components/EmailViewer';

export type {
  EmailAttachmentItem,
  EmailBodySegment,
  EmailLinkItem,
  EmailMessageData,
  EmailVoiceNoteItem,
  InspectionZone,
} from '@/components/EmailViewer';

export interface GlossaryEntry {
  id: string;
  term: string;
  shortTag: string;
  definition: string;
  example: string;
}

export interface DecisionOption {
  id: string;
  label: string;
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
  decisions: DecisionOption[];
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
  { id: 'tutorial', label: 'Krok 1 · Narzędzia' },
  { id: 'bec', label: 'Krok 2 · Faktura BEC' },
  { id: 'voice', label: 'Krok 3a · Deepfake audio' },
  { id: 'shadow-ai', label: 'Krok 3b · Shadow AI' },
  { id: 'business-rules', label: 'Krok 4 · Dla firm' },
  { id: 'summary', label: 'Podsumowanie' },
] as const;

export const INTRO_CONTENT = {
  eyebrow: 'Wprowadzenie',
  title: 'Dlaczego w erze AI każdy może kliknąć za szybko?',
  theory:
    'Oszuści korzystają dziś z narzędzi AI, które piszą bezbłędną polszczyzną i naśladują styl Twoich współpracowników. Największym sprzymierzeńcem ataku nie jest brak wiedzy technicznej, lecz codzienny pośpiech w pracy.',
  reassurance:
    'To szkolenie nie ma zegara, punktów ani testów A/B/C. Przejdziesz je spokojnie we własnym tempie, ćwicząc proste nawyki weryfikacji.',
  examplesHeading: 'Dwie codzienne sytuacje z pracy',
  examples: [
    {
      id: 'ex-invoice',
      label: 'Przykład 1 · Faktura przed końcem miesiąca',
      title: '„Stały dostawca” zmienia numer konta',
      description:
        'W piątek o 15:40 przychodzi idealnie napisany mail od osoby, z którą naprawdę współpracujesz. Prosi o przelew na nowy rachunek z powodu zmiany banku. W pośpiechu łatwo nie zauważyć jednej zmienionej litery w domenie.',
    },
    {
      id: 'ex-voice',
      label: 'Przykład 2 · Pilna notatka głosowa',
      title: '„Prezes” dzwoni lub wysyła krótkie nagranie',
      description:
        'Podczas intensywnego dnia dostajesz krótką wiadomość głosową brzmiącą jak głos przełożonego z prośbą o pilny przelew dla kontrahenta. Zamiast oceniać głos ze słuchu, wystarczy 30 sekund na oddzwonienie pod znany numer.',
    },
  ] satisfies IntroExample[],
};

export const GLOSSARY_TERMS: GlossaryEntry[] = [
  {
    id: 'phishing',
    term: 'Phishing',
    shortTag: 'Podszywanie się',
    definition:
      'Próba wyłudzenia danych, haseł lub pieniędzy poprzez wiadomość udającą zaufaną firmę, bank, urząd albo współpracownika.',
    example: 'Mail z „pilną dopłatą do faktury” kierujący na fałszywą stronę logowania.',
  },
  {
    id: 'spoofing',
    term: 'Spoofing',
    shortTag: 'Fałszywy nadawca',
    definition:
      'Sfałszowanie nazwy wyświetlanej lub użycie adresu e-mail bardzo podobnego do prawdziwego (np. z podmienioną literą lub inną końcówką).',
    example: 'Nazwa wyświetlana „Biuro Rachunkowe”, a prawdziwy adres to biuro@rachunkow0sc-pl.com.',
  },
  {
    id: 'bec',
    term: 'BEC (Business Email Compromise)',
    shortTag: 'Oszustwo biznesowe',
    definition:
      'Atak wymierzony w firmy i freelancerów: oszust podszywa się pod szefa, księgowość lub stałego dostawcę, aby wyłudzić przelew albo zmianę numeru konta.',
    example: 'Mail od „stałego dostawcy” informujący o zmianie numeru rachunku bankowego tuż przed płatnością.',
  },
  {
    id: 'deepfake-audio',
    term: 'Deepfake audio',
    shortTag: 'Klonowanie głosu',
    definition:
      'Nagranie głosowe wygenerowane przez sztuczną inteligencję, które naśladuje barwę i sposób mówienia prawdziwej osoby (np. na podstawie wywiadów lub nagrań online).',
    example: 'Krótka notatka głosowa „od prezesa” z prośbą o natychmiastowy przelew bez standardowej procedury.',
  },
  {
    id: 'shadow-ai',
    term: 'Shadow AI',
    shortTag: 'Nieautoryzowane AI',
    definition:
      'Korzystanie w pracy z darmowych, publicznych narzędzi AI bez zgody firmy — szczególnie wklejanie tam umów, danych klientów lub tajemnic przedsiębiorstwa.',
    example: 'Wrzucenie poufnej umowy klienta z numerami PESEL do publicznego czatu AI z prośbą o streszczenie.',
  },
  {
    id: 'domena',
    term: 'Domena',
    shortTag: 'Adres po znaku @',
    definition:
      'Część adresu e-mail stojąca po znaku @ (lub główny adres strony internetowej przed pierwszym ukośnikiem). To ona pokazuje, do kogo naprawdę należy skrzynka lub strona.',
    example: 'W adresie anna@nordtech.pl domeną jest nordtech.pl — nie nordtech-faktury.com.',
  },
  {
    id: '2fa',
    term: '2FA (uwierzytelnianie dwuskładnikowe)',
    shortTag: 'Podwójna ochrona',
    definition:
      'Dodatkowe potwierdzenie logowania obok hasła — np. kod w aplikacji uwierzytelniającej lub klucz sprzętowy. Nawet jeśli hasło wycieknie, samo hasło nie wystarczy do wejścia na konto.',
    example: 'Po wpisaniu hasła do poczty potwierdzasz logowanie jednym kliknięciem w aplikacji na telefonie.',
  },
];

export const TUTORIAL_CONTENT = {
  stepBadge: 'Krok 1 · Instruktaż',
  title: 'Poznaj cztery bezpieczne sposoby sprawdzania maila',
  theory:
    'Współczesne fałszywe maile mają poprawną polszczyznę, a podstawione strony używają kłódki HTTPS. Kliknij każdą z czterech pulsujących stref w wiadomości, aby zobaczyć, jak sprawdzić ją bez żadnego ryzyka.',
  unlockHint: 'Aktywuj wszystkie 4 podświetlone strefy, aby odblokować przycisk „Dalej”.',
  unlockedHint: 'Świetnie! Wszystkie 4 strefy sprawdzone — możesz przejść do pierwszego ćwiczenia.',
  zoneLabels: {
    sender: 'Nadawca i domena',
    link: 'Podgląd linku lupą',
    attachment: 'Rozszerzenie załącznika',
    verify: 'Inny kanał weryfikacji',
  } satisfies Record<InspectionZone, string>,
  email: {
    id: 'tutorial-email',
    senderName: 'Dział Rozliczeń — NordTech Sp. z o.o.',
    senderEmail: 'faktury@nordt3ch-rozliczenia.pl',
    senderFlagPart: 'nordt3ch-rozliczenia.pl',
    senderFlagLabel: 'Literówka w domenie (cyfra „3” zamiast „e” i obcy człon)',
    senderExplanation:
      'Nazwa wyświetlana brzmi znajomo, ale prawdziwy adres to faktury@nordt3ch-rozliczenia.pl (z cyfrą „3” zamiast „e”). Zawsze sprawdzaj adres po znaku @.',
    recipient: 'biuro@twojafirma.pl',
    subject: 'Przypomnienie o płatności — faktura FV/2026/114',
    date: 'Dzisiaj, 09:14',
    bodyParagraphs: [
      [{ text: 'Dzień dobry,' }],
      [
        {
          text: 'uprzejmie przypominamy o uregulowaniu faktury FV/2026/114. W załączniku przesyłamy dokument do wglądu oraz bezpośredni link do szybkiego potwierdzenia przelewu w portalu kontrahenta.',
        },
      ],
      [{ text: 'Pozdrawiamy, Dział Rozliczeń NordTech' }],
    ],
    link: {
      label: 'Przejdź do panelu płatności NordTech',
      realUrl: 'https://nordt3ch-rozliczenia.secure-pay-login.com/faktura-114',
      httpsNote:
        'Uwaga: kłódka HTTPS oznacza tylko szyfrowane połączenie — nie potwierdza, że strona należy do prawdziwej firmy. Tutaj prawdziwa domena to secure-pay-login.com.',
      isSuspicious: true,
      suspiciousDomainPart: 'secure-pay-login.com',
    },
    attachment: {
      displayName: 'Faktura_FV_2026_114.pdf',
      realName: 'Faktura_FV_2026_114.pdf.exe',
      size: '412 KB',
      explanation:
        'Plik udaje dokument PDF, ale jego prawdziwe rozszerzenie to .pdf.exe — to program wykonywalny, który po uruchomieniu może zainfekować komputer.',
      isSuspicious: true,
    },
    verifyExplanation:
      'Zamiast odpisywać na podejrzany mail lub dzwonić na numer ze stopki, skontaktuj się z firmą pod znanym wcześniej numerem telefonu albo na firmowym komunikatorze.',
  } satisfies EmailMessageData,
};

export const BEC_SCENARIO: ScenarioData = {
  id: 'scenario-bec',
  stepBadge: 'Krok 2 · Ćwiczenie praktyczne (AI BEC)',
  title: 'Podmiana faktury od „stałego dostawcy”',
  theory:
    'Ten mail nie ma ani jednego błędu językowego. Sprawdź go za pomocą poznanych narzędzi (bez podpowiedzi), a potem wybierz swoją reakcję na dolnym pasku.',
  email: {
    id: 'bec-email',
    senderName: 'Marek Kowalczyk — Vektor Druk i Logistyka',
    senderEmail: 'm.kowalczyk@vekt0r-druk.pl',
    senderFlagPart: 'vekt0r-druk.pl',
    senderFlagLabel: 'Cyfra „0” zamiast litery „o” w domenie nadawcy',
    senderExplanation:
      'Domena vekt0r-druk.pl używa cyfry zero zamiast litery „o”. Prawdziwy stały dostawca pisze z domeny vektor-druk.pl.',
    recipient: 'ksiegowosc@twojafirma.pl',
    subject: 'Aktualizacja numeru rachunku — faktura za listopad',
    date: 'Dzisiaj, 14:52',
    bodyParagraphs: [
      [{ text: 'Dzień dobry,' }],
      [
        {
          text: 'dziękujemy za dotychczasową współpracę. W związku z konsolidacją naszych rachunków firmowych ',
        },
        {
          text: 'prosimy o opłacenie dzisiejszej faktury za dostawę materiałów (18 450 zł) na nasz nowy numer konta bankowego',
          redFlagLabel: 'Nagła zmiana numeru rachunku przed samą płatnością',
        },
        { text: '.' },
      ],
      [
        {
          text: 'Zależy nam na zaksięgowaniu wpłaty jeszcze dziś do 16:30, aby utrzymać priorytetowy termin wysyłki w poniedziałek.',
          redFlagLabel: 'Łagodna, biznesowa presja czasu („do 16:30”)',
        },
        { text: ' Zaktualizowane dane zamieściliśmy też w panelu poniżej.' },
      ],
      [{ text: 'Pozdrawiam serdecznie, Marek Kowalczyk' }],
    ],
    link: {
      label: 'Pobierz potwierdzenie nowego numeru rachunku',
      realUrl: 'https://vekt0r-druk.invoice-update.net/iban-2026',
      httpsNote:
        'Strona ma HTTPS, ale prowadzi do obcej domeny invoice-update.net, a nie do oficjalnego serwisu dostawcy.',
      isSuspicious: true,
      suspiciousDomainPart: 'invoice-update.net',
    },
    attachment: {
      displayName: 'Potwierdzenie_zmiany_konta_Vektor.pdf',
      realName: 'Potwierdzenie_zmiany_konta_Vektor.pdf',
      size: '184 KB',
      explanation:
        'Nawet prawdziwy plik PDF bez wirusa może być fałszywym dokumentem przygotowanym przez oszusta. Zmianę rachunku bankowego zawsze potwierdzaj głosowo.',
      isSuspicious: false,
    },
    verifyExplanation:
      'Przy każdej zmianie numeru konta zadzwoń do opiekuna po stronie dostawcy na numer zapisany wcześniej w Twojej książce kontaktów lub na starej umowie.',
  },
  decisions: [
    {
      id: 'approve',
      label: 'Zatwierdź / Zapłać',
      tone: 'risky',
      verdictTitle: 'Ryzykowna decyzja — pieniądze trafiłyby do oszusta',
      feedback:
        'Spokojnie, po to tu ćwiczymy! Mail brzmi bardzo profesjonalnie, ale nadawca użył domeny vekt0r-druk.pl (z cyfrą „0”). Przelew na zmienione konto bez telefonu potwierdzającego to najczęstszy sposób utraty pieniędzy w atakach BEC.',
    },
    {
      id: 'verify',
      label: 'Zweryfikuj innym kanałem',
      tone: 'recommended',
      verdictTitle: 'Bardzo dobra decyzja!',
      feedback:
        'Dokładnie tak. Zamiast ufać samej treści maila, dzwonisz do Marka na znany numer ze starej faktury lub umowy. W 30 sekund dowiesz się, że dostawca nie zmieniał rachunku, a adres vekt0r-druk.pl to podszycie.',
    },
    {
      id: 'report',
      label: 'Zgłoś zagrożenie i zablokuj',
      tone: 'cautious',
      verdictTitle: 'Bezpieczna reakcja ochronna',
      feedback:
        'Świetnie, że wyłapałeś próbę podszycia się (domena vekt0r-druk.pl z zerem i obcy link). Zgłoszenie wiadomości do IT i ostrzeżenie zespołu chroni firmę. Warto też powiadomić prawdziwego dostawcę innym kanałem, że ktoś się pod niego podszywa.',
    },
    {
      id: 'normal',
      label: 'Obsłuż normalnie',
      tone: 'risky',
      verdictTitle: 'Uwaga — standardowa obsługa może uruchomić fałszywy przelew',
      feedback:
        'Przekazanie takiego maila dalej do księgowości bez sprawdzenia domeny (vekt0r-druk.pl) zwiększa ryzyko, że kolejna osoba uzna go za już zweryfikowany. Każdą prośbę o zmianę numeru konta zatrzymuj do potwierdzenia drugim kanałem.',
    },
  ],
  redFlagSummary: [
    'Adres nadawcy: m.kowalczyk@vekt0r-druk.pl — cyfra „0” zamiast litery „o”.',
    'Nagła zmiana numeru konta bankowego tuż przed płatnością wysokiej faktury.',
    'Łagodna presja czasu („dziś do 16:30”), mimo bardzo uprzejmego tonu.',
    'Link prowadzi do obcej domeny invoice-update.net, mimo że używa protokołu HTTPS.',
  ],
};

export const VOICE_SCENARIO: ScenarioData = {
  id: 'scenario-voice',
  stepBadge: 'Krok 3a · Ćwiczenie praktyczne (Deepfake audio)',
  title: 'Pilna notatka głosowa „od prezesa”',
  theory:
    'Sztuczna inteligencja potrafi sklonować głos na podstawie krótkiego nagrania z sieci. Nie próbuj zgadywać ze słuchu, czy głos jest prawdziwy — liczy się procedura potwierdzenia.',
  email: {
    id: 'voice-email',
    senderName: 'Anna Nowak (Prezes Zarządu)',
    senderEmail: 'a.nowak@zarzad-pilne-kontakt.pl',
    senderFlagPart: 'zarzad-pilne-kontakt.pl',
    senderFlagLabel: 'Zewnętrzna, nieoficjalna domena zamiast firmowej',
    senderExplanation:
      'Adres a.nowak@zarzad-pilne-kontakt.pl nie należy do oficjalnej domeny firmy. Oszust liczy na to, że po odsłuchaniu znajomego głosu nie spojrzysz na nadawcę.',
    recipient: 'finanse@twojafirma.pl',
    subject: 'Pilne — jestem w trakcie spotkania, posłuchaj proszę',
    date: 'Dzisiaj, 11:08',
    bodyParagraphs: [
      [
        {
          text: 'Cześć, nie mogę teraz rozmawiać, bo wchodzę na spotkanie z inwestorem. ',
          redFlagLabel: 'Uzasadnienie, dlaczego „nie możesz oddzwonić”',
        },
        {
          text: 'Zostawiłam Ci krótką notatkę głosową poniżej — załatw proszę ten przelew ekspresowy jeszcze przed południem.',
          redFlagLabel: 'Żądanie pilnego przelewu z pominięciem zwykłej ścieżki',
        },
      ],
      [{ text: 'Dzięki, Anna' }],
    ],
    voiceNote: {
      title: 'Notatka_glosowa_Anna_Nowak.m4a',
      durationLabel: '0:14',
      speechText:
        'Cześć, tu Anna. Wchodzę właśnie na zamknięte spotkanie i nie mogę odebrać telefonu. Musimy pilnie opłacić zaliczkę czterdzieści dwa tysiące złotych dla kancelarii, bo inaczej przepadnie termin. Numer konta prześlę za chwilę, zrób to proszę od razu i daj znać mailem.',
      transcript:
        '„Cześć, tu Anna. Wchodzę właśnie na zamknięte spotkanie i nie mogę odebrać telefonu. Musimy pilnie opłacić zaliczkę 42 000 zł dla kancelarii, bo inaczej przepadnie termin. Numer konta prześlę za chwilę, zrób to proszę od razu i daj znać mailem.”',
      warningNote:
        'Nawet jeśli barwa głosu brzmi naturalnie, samo nagranie nigdy nie potwierdza tożsamości przy operacjach finansowych.',
    },
    verifyExplanation:
      'Napisz do prezesa na firmowym komunikatorze (np. Teams/Slack) lub zadzwoń na znany numer służbowy — nawet jeśli w nagraniu padło „nie mogę odebrać”. Prawdziwy przełożony doceni zachowanie procedury.',
  },
  decisions: [
    {
      id: 'approve',
      label: 'Zatwierdź / Zapłać',
      tone: 'risky',
      verdictTitle: 'Zatrzymaj się — głos może być wygenerowany przez AI',
      feedback:
        'Oszuści wykorzystują autorytet przełożonego i argument „jestem na spotkaniu”, żeby zniechęcić Cię do weryfikacji. Zauważ też, że mail przyszedł z obcej domeny zarzad-pilne-kontakt.pl.',
    },
    {
      id: 'verify',
      label: 'Zweryfikuj innym kanałem',
      tone: 'recommended',
      verdictTitle: 'Wzorowa reakcja!',
      feedback:
        'Nie zgadujesz, czy nagranie to deepfake — po prostu potwierdzasz prośbę na firmowym komunikatorze lub pod znanym numerem telefonu. Procedura weryfikacji zawsze wygrywa z najskuteczniejszym klonem głosu.',
    },
    {
      id: 'report',
      label: 'Zgłoś zagrożenie i zablokuj',
      tone: 'cautious',
      verdictTitle: 'Bezpieczna i czujna decyzja',
      feedback:
        'Zewnętrzna domena zarzad-pilne-kontakt.pl i presja na natychmiastowy przelew to wyraźne sygnały ataku. Zgłoszenie do działu bezpieczeństwa i krótka wiadomość do prawdziwej Anny na komunikatorze firmowym zamkną temat bezpiecznie.',
    },
    {
      id: 'normal',
      label: 'Obsłuż normalnie',
      tone: 'risky',
      verdictTitle: 'Ryzyko obejścia procedur bezpieczeństwa',
      feedback:
        'Odpisanie na ten mail z potwierdzeniem gotowości do przelewu otwiera oszustowi drogę do wysłania fałszywego numeru konta. Zawsze najpierw weryfikuj prośbę niezależnym kanałem.',
    },
  ],
  redFlagSummary: [
    'Obca domena nadawcy: zarzad-pilne-kontakt.pl zamiast domeny firmowej.',
    'Celowe zniechęcanie do kontaktu telefonicznego („wchodzę na zamknięte spotkanie”).',
    'Presja czasu i wysoka kwota (42 000 zł) poza standardowym obiegiem akceptacji.',
    'Notatka głosowa może być klonem głosu AI — nie oceniaj jej ze słuchu.',
  ],
};

export const SHADOW_AI_SCENARIO: ScenarioData = {
  id: 'scenario-shadow-ai',
  stepBadge: 'Krok 3b · Ćwiczenie praktyczne (Shadow AI)',
  title: 'Poufna umowa klienta i darmowe narzędzie AI',
  theory:
    'Zasada ochrony danych: darmowe publiczne narzędzia AI mogą zapisywać lub wykorzystywać wklejony tekst do trenowania modeli. Nigdy nie wklejaj tam umów, danych osobowych ani tajemnic firmy.',
  email: {
    id: 'shadow-ai-email',
    senderName: 'Kamil Wiśniewski (Dział Sprzedaży)',
    senderEmail: 'k.wisniewski@twojafirma.pl',
    senderExplanation:
      'Tym razem nadawca jest prawdziwym współpracownikiem z Twojej firmy! Zagrożenie nie wynika z włamania, lecz z niebezpiecznej prośby o wyciek danych (Shadow AI).',
    recipient: 'ty@twojafirma.pl',
    subject: 'Szybka prośba — streszczenie umowy klienta przed 15:00',
    date: 'Dzisiaj, 13:45',
    bodyParagraphs: [
      [{ text: 'Hej, mam za 15 minut spotkanie z klientem i nie zdążę przeczytać całości.' }],
      [
        {
          text: 'Wrzuć proszę załączoną umowę (są tam stawki, dane osobowe właściciela i numery PESEL) do tego darmowego czatu AI online',
          redFlagLabel: 'Prośba o wklejenie danych wrażliwych (PESEL, stawki, umowa) do publicznego AI',
        },
        {
          text: ' i wyślij mi 5 punktów z najważniejszymi zapisami. Nie wymaga nawet logowania, więc pójdzie błyskawicznie!',
          redFlagLabel: 'Narzędzie bez umowy powierzenia danych i bez zgody firmy (Shadow AI)',
        },
      ],
      [{ text: 'Dzięki wielkie! Kamil' }],
    ],
    link: {
      label: 'Otwórz darmowy generator streszczeń AI',
      realUrl: 'https://free-public-ai-summary.example/upload-doc',
      httpsNote:
        'Strona ma HTTPS, ale to nieautoryzowane, publiczne narzędzie AI. Wgranie tam pliku oznacza utratę kontroli nad poufną umową i naruszenie RODO.',
      isSuspicious: true,
      suspiciousDomainPart: 'free-public-ai-summary.example',
    },
    attachment: {
      displayName: 'Umowa_Klient_VIP_DaneOsobowe.docx',
      realName: 'Umowa_Klient_VIP_DaneOsobowe.docx',
      size: '318 KB',
      explanation:
        'Sam plik jest zwykłym dokumentem Word od kolegi, ale zawiera dane objęte tajemnicą handlową i RODO — nie wolno go wgrywać do publicznych narzędzi AI.',
      isSuspicious: false,
    },
    verifyExplanation:
      'Odpowiedz Kamilowi lub zadzwoń do niego i wyjaśnij, że nie można wgrywać danych klientów do publicznego AI — zapytaj IT/IOD o zatwierdzone narzędzie firmowe albo streść dokument ręcznie.',
  },
  decisions: [
    {
      id: 'paste-ai',
      label: 'Wklej umowę do darmowego AI',
      tone: 'risky',
      verdictTitle: 'Niebezpieczne — to wyciek poufnych danych (Shadow AI)',
      feedback:
        'Nawet jeśli prośba przyszła od prawdziwego kolegi w dobrych intencjach, wklejenie umowy ze stawkami i numerami PESEL do publicznego narzędzia narusza tajemnicę firmy i RODO. Zawsze odmawiaj w takich sytuacjach.',
    },
    {
      id: 'refuse-safe',
      label: 'Odmów i użyj bezpiecznej metody',
      tone: 'recommended',
      verdictTitle: 'Świetna, odpowiedzialna decyzja!',
      feedback:
        'Dokładnie tak. Chronisz dane klienta i tajemnicę firmy: odmawiasz wklejenia umowy do publicznego AI, a zamiast tego streszczasz kluczowe punkty ręcznie albo korzystasz wyłącznie z narzędzia zatwierdzonego przez firmę (po usunięciu danych osobowych).',
    },
    {
      id: 'verify',
      label: 'Zweryfikuj innym kanałem / zapytaj IT',
      tone: 'recommended',
      verdictTitle: 'Bardzo rozsądne podejście!',
      feedback:
        'Jeśli nie masz pewności, czy firma udostępnia bezpieczne, licencjonowane narzędzie AI z ochroną danych, zapytanie działu IT lub inspektora ochrony danych chroni cały zespół przed przypadkowym wyciekiem.',
    },
    {
      id: 'report',
      label: 'Zgłoś zagrożenie i zablokuj nadawcę',
      tone: 'cautious',
      verdictTitle: 'Warto zareagować, ale bez blokowania kolegi',
      feedback:
        'Kamil jest prawdziwym pracownikiem z firmowej domeny — po prostu nie zdawał sobie sprawy z ryzyka Shadow AI. Wystarczy życzliwie odmówić, przypomnieć zasadę ochrony danych i ewentualnie zapytać IT o bezpieczne narzędzie dla zespołu.',
    },
  ],
  redFlagSummary: [
    'Mail jest od prawdziwego współpracownika, ale sama czynność grozi wyciekiem danych.',
    'Dokument zawiera dane osobowe (PESEL) i poufne stawki handlowe klienta.',
    'Publiczne darmowe narzędzie AI bez umowy firmowej nie chroni wklejanych plików.',
    'Bezpieczna reakcja to uprzejma odmowa i ręczne streszczenie lub zatwierdzone narzędzie firmowe.',
  ],
};

export const BUSINESS_RULES_CONTENT = {
  stepBadge: 'Krok 4 · Dla firm i zespołów',
  title: '5 prostych zasad, które chronią firmę każdego dnia',
  theory:
    'Nie musisz rozpoznawać każdego triku AI. Wystarczy pięć codziennych nawyków, które zatrzymują większość współczesnych oszustw.',
  checklistHint: 'Możesz odhaczać zasady podczas czytania (opcjonalnie):',
  rules: [
    {
      id: 'rule-second-channel',
      title: '1. Zasada drugiego kanału przy zmianie płatności',
      description:
        'Każdą zmianę numeru konta, pilny przelew albo prośbę finansową „od szefa” potwierdzaj telefonicznie pod wcześniej znanym numerem lub na firmowym komunikatorze.',
    },
    {
      id: 'rule-domain',
      title: '2. Kontrola domeny nadawcy i podgląd linku',
      description:
        'Zawsze sprawdzaj pełny adres po znaku @ oraz prawdziwy cel linku. Idealna polszczyzna i kłódka HTTPS nie są już dowodem autentyczności.',
    },
    {
      id: 'rule-shadow-ai',
      title: '3. Zakaz wklejania poufnych danych do publicznego AI',
      description:
        'Nie wgrywaj umów, faktur, danych osobowych klientów ani tajemnic handlowych do darmowych, niezatwierdzonych narzędzi AI.',
    },
    {
      id: 'rule-2fa',
      title: '4. Menedżer haseł i uwierzytelnianie 2FA',
      description:
        'Włącz 2FA w poczcie, bankowości i systemach firmowych oraz używaj unikalnych haseł z menedżera — utrudnia to przejęcie prawdziwej skrzynki.',
    },
    {
      id: 'rule-calm-urgency',
      title: '5. Spokojna obsługa prawdziwych pilnych maili',
      description:
        'Nie każda pilna wiadomość to atak, ale każda zasługuje na 30 sekund chłodnej weryfikacji. Prawdziwy klient i przełożony zawsze zrozumieją ostrożność.',
    },
  ] satisfies BusinessRule[],
};

export const SUMMARY_CONTENT = {
  eyebrow: 'Szkolenie ukończone',
  title: 'Świetna robota! Masz już najważniejsze nawyki.',
  theory:
    'Wiesz już, jak bezpiecznie sprawdzać nadawcę, linki i załączniki, dlaczego nie warto zgadywać głosu ze słuchu oraz jak chronić dane przed publicznym AI.',
  recapItems: [
    'Sprawdzasz pełną domenę nadawcy i cel linku bez klikania.',
    'Potwierdzasz zmiany numeru konta i pilne przelewy drugim kanałem.',
    'Nie wklejasz umów ani danych osobowych do publicznych narzędzi AI.',
  ],
  nextCtaLabel: 'Przejdź do Symulacji',
  restartLabel: 'Powtórz szkolenie od początku',
};
