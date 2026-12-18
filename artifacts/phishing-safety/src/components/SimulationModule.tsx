import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  Inbox,
  Link2,
  Loader2,
  Lock,
  MailCheck,
  Paperclip,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  useEvaluateSimulationSession,
  useGetSimulationSession,
  type SimulationAnswerInputDecision,
  type SimulationEvaluationResult,
  type SimulationPlayableScenario,
} from '@workspace/api-client-react';
import { CertificateSection } from '@/components/certificate-section';
import { Badge, Button } from '@/components/phishguard-ui';
import './SimulationModule.css';

const DEFAULT_SESSION_SIZE = 6;
const INITIAL_ARRIVED_COUNT = 2;
const MAX_INBOX_CONCURRENT = 3; // 1 being read + at most 2 waiting

type MailFolder = 'inbox' | 'accepted' | 'reported';

type SimulationActionKey =
  | 'inspect-sender'
  | 'inspect-link'
  | 'inspect-attachment'
  | 'accept'
  | 'report'
  | 'click-link';

const ACTION_LABELS: Record<SimulationActionKey, string> = {
  'inspect-sender': 'Sprawdzono nadawcę',
  'inspect-link': 'Podejrzano adres linku',
  'inspect-attachment': 'Sprawdzono załącznik',
  accept: 'Zaakceptowano (bezpieczna)',
  report: 'Zgłoszono phishing (podejrzana)',
  'click-link': 'Kliknięto link (symulacja)',
};

const FOLDER_LABELS: Record<MailFolder, string> = {
  inbox: 'Odebrane',
  accepted: 'Zaakceptowane',
  reported: 'Zgłoszone',
};

const DIFFICULTY_LABELS: Record<SimulationPlayableScenario['difficulty'], string> = {
  beginner: 'Podstawowy',
  intermediate: 'Średniozaawansowany',
  advanced: 'Zaawansowany',
};

const VERDICT_LABELS: Record<SimulationAnswerInputDecision, string> = {
  safe: 'Bezpieczna',
  suspicious: 'Podejrzana (phishing)',
};

function folderToDecision(folder: MailFolder): SimulationAnswerInputDecision | null {
  if (folder === 'accepted') return 'safe';
  if (folder === 'reported') return 'suspicious';
  return null;
}

function getInitials(name: string): string {
  const words = name.replace(/[—–-].*$/, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getSnippet(body: string): string {
  const singleLine = body.replace(/\s+/g, ' ').trim();
  return singleLine.length > 88 ? `${singleLine.slice(0, 88)}…` : singleLine;
}

function getScoreSummaryMessage(scorePercent: number): string {
  if (scorePercent === 100) {
    return 'Świetna robota! Wszystkie wiadomości w skrzynce zostały właściwie ocenione.';
  }
  if (scorePercent >= 75) {
    return 'Bardzo dobry wynik. Sprawdź poniżej pojedyncze sygnały, które mogły umknąć podczas przeglądania poczty.';
  }
  if (scorePercent >= 50) {
    return 'Niezły początek — część zagrożeń udało się wyłapać, ale kilka wiadomości wymagało dokładniejszej weryfikacji.';
  }
  return 'Wartościowy trening. Przejrzyj poniższe wyjaśnienia i uruchom kolejną symulację, zwracając uwagę na adres nadawcy i linki.';
}

export function SimulationModule() {
  const [sessionSeed, setSessionSeed] = useState(0);
  const [arrivedCount, setArrivedCount] = useState(0);
  const [activeFolder, setActiveFolder] = useState<MailFolder>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileReadingOpen, setMobileReadingOpen] = useState(false);

  const [foldersById, setFoldersById] = useState<Record<string, MailFolder>>({});
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});
  const [actionHistory, setActionHistory] = useState<Record<string, SimulationActionKey[]>>({});

  // Per-message inspection UI state
  const [senderOpen, setSenderOpen] = useState(false);
  const [hoveredLinkIdx, setHoveredLinkIdx] = useState<number | null>(null);
  const [pinnedLinkIdx, setPinnedLinkIdx] = useState<number | null>(null);
  const [clickedLinkIndices, setClickedLinkIndices] = useState<number[]>([]);
  const [openAttachments, setOpenAttachments] = useState<number[]>([]);
  const [clickNotice, setClickNotice] = useState<string | null>(null);

  const [evaluationResult, setEvaluationResult] = useState<SimulationEvaluationResult | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  const sessionQuery = useGetSimulationSession(
    { count: DEFAULT_SESSION_SIZE },
    {
      query: {
        queryKey: ['simulation-session', sessionSeed],
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  );

  const evaluateMutation = useEvaluateSimulationSession();

  const scenarios = useMemo(
    () => (sessionQuery.data?.status === 'ready' ? sessionQuery.data.scenarios : []),
    [sessionQuery.data],
  );

  // Initialize first 2 emails when scenarios load (1 opened + 1 unread)
  useEffect(() => {
    if (scenarios.length === 0) {
      setArrivedCount(0);
      setSelectedId(null);
      return;
    }
    const initial = Math.min(INITIAL_ARRIVED_COUNT, scenarios.length);
    setArrivedCount(initial);
    setSelectedId(scenarios[0].id);
    setReadIds({ [scenarios[0].id]: true });
    setFoldersById({});
    setActionHistory({});
    setActiveFolder('inbox');
    setMobileReadingOpen(false);
  }, [scenarios]);

  const arrivedScenarios = useMemo(
    () => scenarios.slice(0, arrivedCount),
    [scenarios, arrivedCount],
  );

  const getFolder = useCallback(
    (id: string): MailFolder => foldersById[id] ?? 'inbox',
    [foldersById],
  );

  const folderCounts = useMemo(() => {
    const counts: Record<MailFolder, number> = {
      inbox: 0,
      accepted: 0,
      reported: 0,
    };
    for (const sc of arrivedScenarios) {
      counts[getFolder(sc.id)] += 1;
    }
    return counts;
  }, [arrivedScenarios, getFolder]);

  // Adaptive live incoming pacing:
  // - Never exceeds MAX_INBOX_CONCURRENT (3 total = 1 reading + 2 waiting)
  // - Fast delivery (650ms) when inbox is empty so fast users never wait
  // - Gentle trickle (3.2s / 6.5s) while 1-2 emails are in inbox
  useEffect(() => {
    if (evaluationResult || scenarios.length === 0 || arrivedCount >= scenarios.length) {
      return;
    }
    if (folderCounts.inbox >= MAX_INBOX_CONCURRENT) {
      return;
    }

    const delayMs =
      folderCounts.inbox === 0 ? 650 : folderCounts.inbox === 1 ? 3200 : 6500;

    const timer = window.setTimeout(() => {
      const nextScenario = scenarios[arrivedCount];
      setArrivedCount((prev) => Math.min(scenarios.length, prev + 1));
      if (nextScenario && folderCounts.inbox === 0 && activeFolder === 'inbox') {
        setSelectedId(nextScenario.id);
        setReadIds((prev) => ({ ...prev, [nextScenario.id]: true }));
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [activeFolder, arrivedCount, evaluationResult, folderCounts.inbox, scenarios]);

  // Reset inspection UI when switching selected email
  useEffect(() => {
    setSenderOpen(false);
    setHoveredLinkIdx(null);
    setPinnedLinkIdx(null);
    setClickedLinkIndices([]);
    setOpenAttachments([]);
    setClickNotice(null);
  }, [selectedId]);

  const visibleEmails = useMemo(
    () =>
      arrivedScenarios
        .filter((sc) => getFolder(sc.id) === activeFolder)
        .slice()
        .reverse(),
    [arrivedScenarios, activeFolder, getFolder],
  );

  const selectedScenario = useMemo(
    () => arrivedScenarios.find((sc) => sc.id === selectedId) ?? null,
    [arrivedScenarios, selectedId],
  );

  const triagedCount = folderCounts.accepted + folderCounts.reported;
  const allArrived = scenarios.length > 0 && arrivedCount >= scenarios.length;
  const allTriaged = allArrived && triagedCount === scenarios.length;

  const scrollToStage = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < 84) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const recordAction = useCallback((scenarioId: string, actionKey: SimulationActionKey) => {
    setActionHistory((prev) => {
      const existing = prev[scenarioId] ?? [];
      if (existing.includes(actionKey)) return prev;
      return { ...prev, [scenarioId]: [...existing, actionKey] };
    });
  }, []);

  const handleSelectEmail = useCallback((id: string) => {
    setSelectedId(id);
    setReadIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    setMobileReadingOpen(true);
  }, []);

  const handleMoveEmail = useCallback(
    (scenarioId: string, targetFolder: MailFolder, actionKey?: SimulationActionKey) => {
      setFoldersById((prev) => ({ ...prev, [scenarioId]: targetFolder }));
      setReadIds((prev) => (prev[scenarioId] ? prev : { ...prev, [scenarioId]: true }));
      if (actionKey) {
        recordAction(scenarioId, actionKey);
      }

      if (targetFolder !== activeFolder) {
        const remaining = visibleEmails.filter((sc) => sc.id !== scenarioId);
        if (remaining.length > 0) {
          setSelectedId(remaining[0].id);
          setReadIds((prev) => ({ ...prev, [remaining[0].id]: true }));
        } else {
          setSelectedId(null);
          setMobileReadingOpen(false);
        }
      }
    },
    [activeFolder, recordAction, visibleEmails],
  );

  const handlePullNextEmail = useCallback(() => {
    if (arrivedCount >= scenarios.length) return;
    const nextScenario = scenarios[arrivedCount];
    setArrivedCount((prev) => Math.min(scenarios.length, prev + 1));
    if (nextScenario && folderCounts.inbox === 0 && activeFolder === 'inbox') {
      setSelectedId(nextScenario.id);
      setReadIds((prev) => ({ ...prev, [nextScenario.id]: true }));
    }
  }, [activeFolder, arrivedCount, folderCounts.inbox, scenarios]);

  const handleFinishSession = useCallback(async () => {
    if (!allTriaged) return;
    const answers = scenarios
      .map((sc) => {
        const decision = folderToDecision(getFolder(sc.id));
        return decision ? { scenarioId: sc.id, decision } : null;
      })
      .filter((item): item is { scenarioId: string; decision: SimulationAnswerInputDecision } =>
        Boolean(item),
      );

    if (answers.length !== scenarios.length) return;

    setEvaluationError(null);
    try {
      const result = await evaluateMutation.mutateAsync({ data: { answers } });
      setEvaluationResult(result);
      scrollToStage();
    } catch {
      setEvaluationError(
        'Nie udało się ocenić skrzynki. Sprawdź połączenie i spróbuj ponownie.',
      );
    }
  }, [allTriaged, evaluateMutation, getFolder, scenarios, scrollToStage]);

  const handleStartNewSession = useCallback(() => {
    setArrivedCount(0);
    setActiveFolder('inbox');
    setSelectedId(null);
    setMobileReadingOpen(false);
    setFoldersById({});
    setReadIds({});
    setActionHistory({});
    setEvaluationResult(null);
    setEvaluationError(null);
    evaluateMutation.reset();
    setSessionSeed((prev) => prev + 1);
    scrollToStage();
  }, [evaluateMutation, scrollToStage]);

  // Loading state
  if (sessionQuery.isPending) {
    return (
      <div className="sim-shell" ref={stageRef} data-testid="simulation-loading">
        <div className="sim-state-card">
          <span className="sim-state-icon is-loading" aria-hidden="true">
            <Loader2 size={24} />
          </span>
          <h3>Uruchamiam skrzynkę symulacyjną</h3>
          <p>
            Łączę z fikcyjną pocztą i przygotowuję wiadomości bezpieczne oraz podejrzane do
            bieżącej obsługi.
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (sessionQuery.isError || !sessionQuery.data) {
    return (
      <div className="sim-shell" ref={stageRef} data-testid="simulation-error">
        <div className="sim-state-card is-error">
          <span className="sim-state-icon is-error" aria-hidden="true">
            <AlertCircle size={24} />
          </span>
          <h3>Nie udało się otworzyć symulacji</h3>
          <p>
            Wystąpił problem podczas pobierania wiadomości z serwera. Spróbuj ponownie za chwilę.
          </p>
          <div className="sim-state-actions">
            <Button onClick={handleStartNewSession} data-testid="button-retry-simulation">
              <RefreshCw size={17} aria-hidden="true" />
              Spróbuj ponownie
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Insufficient scenarios state
  if (sessionQuery.data.status === 'insufficient_scenarios' || scenarios.length === 0) {
    return (
      <div className="sim-shell" ref={stageRef} data-testid="simulation-insufficient">
        <div className="sim-state-card">
          <span className="sim-state-icon" aria-hidden="true">
            <Inbox size={24} />
          </span>
          <h3>Brak wystarczającej liczby aktywnych scenariuszy</h3>
          <p>
            Aby uruchomić skrzynkę symulacyjną, w bibliotece musi być aktywna co najmniej jedna
            wiadomość bezpieczna i jedna podejrzana. Dostępne: {sessionQuery.data.availableSafe}{' '}
            bezpiecznych, {sessionQuery.data.availableSuspicious} podejrzanych.
          </p>
          <div className="sim-state-actions">
            <Button onClick={handleStartNewSession} data-testid="button-recheck-scenarios">
              <RefreshCw size={17} aria-hidden="true" />
              Sprawdź ponownie
            </Button>
            <Button href="/szkolenie" variant="secondary">
              Wróć do szkolenia
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Summary / Results view
  if (evaluationResult) {
    return (
      <div className="sim-shell" ref={stageRef} data-testid="simulation-results">
        <section className="sim-summary-hero" aria-labelledby="sim-score-heading">
          <div className="sim-summary-main">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              Raport po obsłudze skrzynki
            </div>
            <h2 id="sim-score-heading" data-testid="simulation-score-heading">
              Trafne decyzje: {evaluationResult.correctCount} z {evaluationResult.total} (
              {evaluationResult.scorePercent}%)
            </h2>
            <p className="sim-summary-lead">
              {getScoreSummaryMessage(evaluationResult.scorePercent)}
            </p>
          </div>

          <div className="sim-summary-actions">
            <Button onClick={handleStartNewSession} data-testid="button-restart-simulation">
              <RotateCcw size={17} aria-hidden="true" />
              Nowa sesja skrzynki
            </Button>
            <Button href="/szkolenie" variant="secondary">
              Powtórz szkolenie
            </Button>
          </div>
        </section>

        <section className="sim-review-section" aria-labelledby="sim-review-heading">
          <div className="sim-section-head">
            <h3 id="sim-review-heading">Przegląd wiadomości ze skrzynki</h3>
            <p>
              Zobacz swoje decyzje, wykonane sprawdzenia oraz sygnały i wskazówki z biblioteki
              scenariuszy.
            </p>
          </div>

          <div className="sim-review-list">
            {evaluationResult.items.map((item, idx) => {
              const actions = actionHistory[item.scenarioId] ?? [];
              const finalFolder = getFolder(item.scenarioId);
              const clickedSuspiciousLink =
                actions.includes('click-link') && item.verdict === 'suspicious';

              return (
                <article
                  key={item.scenarioId}
                  className={`sim-review-card ${item.isCorrect ? 'is-correct' : 'is-incorrect'}`}
                  data-testid={`review-item-${idx}`}
                >
                  <div className="sim-review-top">
                    <div className="sim-review-title-block">
                      <span className="sim-review-index">
                        Wiadomość {idx + 1} · {item.category} · {DIFFICULTY_LABELS[item.difficulty]}
                      </span>
                      <h4>{item.subject}</h4>
                      <div className="sim-review-sender">
                        <strong>{item.senderName}</strong>{' '}
                        <span className="sim-mono">&lt;{item.senderEmail}&gt;</span>
                      </div>
                    </div>

                    <div className="sim-review-outcome">
                      {item.isCorrect ? (
                        <span className="sim-outcome-pill is-correct">
                          <CheckCircle2 size={16} aria-hidden="true" />
                          Trafna decyzja
                        </span>
                      ) : (
                        <span className="sim-outcome-pill is-incorrect">
                          <XCircle size={16} aria-hidden="true" />
                          Błędna decyzja
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="sim-verdict-compare">
                    <div className="sim-verdict-box">
                      <span>Twoja decyzja ({FOLDER_LABELS[finalFolder]}):</span>
                      <Badge variant={item.playerDecision}>
                        {VERDICT_LABELS[item.playerDecision]}
                      </Badge>
                    </div>
                    <div className="sim-verdict-box">
                      <span>Prawidłowa ocena:</span>
                      <Badge variant={item.verdict}>{VERDICT_LABELS[item.verdict]}</Badge>
                    </div>
                  </div>

                  <div className="sim-review-block">
                    <h5>Twoje działania</h5>
                    {actions.length > 0 ? (
                      <div className="sim-action-chips">
                        {actions.map((actionKey) => (
                          <span
                            key={actionKey}
                            className={`sim-action-chip${actionKey === 'click-link' && item.verdict === 'suspicious' ? ' is-risky' : ''}`}
                          >
                            {ACTION_LABELS[actionKey]}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="sim-muted-note">Brak dodatkowych akcji przed oceną.</p>
                    )}
                    {clickedSuspiciousLink && (
                      <p className="sim-warning-inline">
                        <AlertTriangle size={15} aria-hidden="true" />
                        <span>
                          W tej podejrzanej wiadomości wykonano symulowane kliknięcie linku — w
                          prawdziwej poczcie groziłoby to przejściem na stronę wyłudzającą dane.
                        </span>
                      </p>
                    )}
                  </div>

                  {item.senderExplanation && (
                    <div className="sim-review-block">
                      <h5>Analiza nadawcy</h5>
                      <p>{item.senderExplanation}</p>
                    </div>
                  )}

                  {item.links.length > 0 && (
                    <div className="sim-review-block">
                      <h5>Linki w wiadomości (nieaktywne)</h5>
                      <ul className="sim-meta-details-list">
                        {item.links.map((link, lIdx) => (
                          <li key={`${link.url}-${lIdx}`}>
                            <strong>{link.label}:</strong>{' '}
                            <span className="sim-mono">{link.url}</span>
                            {link.httpsNote && (
                              <span className="sim-meta-note"> — {link.httpsNote}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.attachments.length > 0 && (
                    <div className="sim-review-block">
                      <h5>Załączniki w wiadomości (nieaktywne)</h5>
                      <ul className="sim-meta-details-list">
                        {item.attachments.map((att, aIdx) => (
                          <li key={`${att.realName}-${aIdx}`}>
                            <strong>{att.displayName}</strong>{' '}
                            <span className="sim-mono">
                              ({att.realName}, {att.size})
                            </span>
                            {att.explanation && (
                              <span className="sim-meta-note"> — {att.explanation}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.clues.length > 0 && (
                    <div className="sim-review-block">
                      <h5>{item.isCorrect ? 'Kluczowe sygnały' : 'Przeoczone sygnały'}</h5>
                      <ul className="sim-clues-list">
                        {item.clues.map((clue, cIdx) => (
                          <li key={`${clue.title}-${cIdx}`}>
                            <strong>{clue.title}:</strong> {clue.explanation}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.tips.length > 0 && (
                    <div className="sim-review-block">
                      <h5>Wskazówki na przyszłość</h5>
                      <ul className="sim-tips-list">
                        {item.tips.map((tip, tIdx) => (
                          <li key={tIdx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section
          className="sim-certificate-section"
          id="simulation-certificate"
          aria-labelledby="sim-cert-heading"
          data-testid="simulation-certificate-section"
        >
          {evaluationResult.scorePercent >= 60 ? (
            <>
              <div className="sim-section-head">
                <div className="eyebrow">
                  <span className="eyebrow-dot" />
                  Certyfikat ukończenia
                </div>
                <h3 id="sim-cert-heading">
                  <Award size={22} aria-hidden="true" /> Odbierz certyfikat ukończenia symulacji
                </h3>
                <p>
                  Zaliczyłeś test z wynikiem {evaluationResult.scorePercent}% ({evaluationResult.correctCount}
                  /{evaluationResult.total} trafnych decyzji — próg zaliczenia to min. 60%). Wpisz
                  imię i nazwisko, aby pobrać certyfikat lub dodać go do LinkedIn.
                </p>
              </div>
              <CertificateSection
                courseTitle="Praktyczna symulacja skrzynki e-mail PhishGuard"
                description="Wpisz imię i nazwisko, aby wygenerować potwierdzenie ukończenia symulacji PhishGuard — gotowe do pobrania jako PNG, zapisania jako PDF lub dodania do CV i LinkedIn."
                confirmationLead="pomyślnie ukończył(a)"
              />
            </>
          ) : (
            <div
              className="training-certificate-locked"
              data-testid="simulation-certificate-locked"
            >
              <div className="training-certificate-locked-head">
                <Lock size={20} aria-hidden="true" />
                <strong id="sim-cert-heading">
                  Certyfikat wymaga co najmniej 60% trafnych decyzji
                </strong>
              </div>
              <p>
                Twój wynik to {evaluationResult.scorePercent}% ({evaluationResult.correctCount}/
                {evaluationResult.total}). Aby zaliczyć test i odblokować imienny certyfikat
                PhishGuard, osiągnij minimum 60% poprawnych odpowiedzi.
              </p>
              <Button
                size="small"
                onClick={handleStartNewSession}
                data-testid="button-retry-for-certificate"
              >
                <RotateCcw size={16} aria-hidden="true" />
                Spróbuj ponownie
              </Button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Active webmail client workspace
  const selectedFolder = selectedScenario ? getFolder(selectedScenario.id) : null;
  const activePreviewLink =
    selectedScenario && (hoveredLinkIdx !== null || pinnedLinkIdx !== null)
      ? selectedScenario.links[hoveredLinkIdx ?? pinnedLinkIdx ?? 0] ?? null
      : null;

  return (
    <div className="sim-shell" ref={stageRef} data-testid="simulation-module">
      {/* Compact Mail Client Status Bar */}
      <div className="mail-client-bar">
        <div className="mail-live-status">
          <span className={`mail-live-dot${allArrived ? ' is-idle' : ''}`} aria-hidden="true" />
          <span data-testid="simulation-live-status">
            {allArrived
              ? `Odebrano wszystkie (${arrivedCount}/${scenarios.length})`
              : `Poczta na żywo · ${arrivedCount} z ${scenarios.length}`}
          </span>
          {!allArrived && folderCounts.inbox < MAX_INBOX_CONCURRENT && (
            <button
              type="button"
              className="mail-pull-btn"
              onClick={handlePullNextEmail}
              data-testid="button-pull-next-email"
            >
              <RefreshCw size={13} aria-hidden="true" />
              Odbierz teraz
            </button>
          )}
        </div>

        <div className="mail-bar-right">
          <span className="mail-triage-counter" data-testid="simulation-confirmed-count">
            Oceniono: {triagedCount} / {scenarios.length}
          </span>
          <Button
            size="small"
            onClick={() => void handleFinishSession()}
            disabled={!allTriaged || evaluateMutation.isPending}
            data-testid="button-finish-simulation"
          >
            {evaluateMutation.isPending ? (
              <>
                <Loader2 size={15} className="mail-spin" aria-hidden="true" />
                Oceniam...
              </>
            ) : (
              <>
                <MailCheck size={16} aria-hidden="true" />
                Zakończ i sprawdź wynik
              </>
            )}
          </Button>
        </div>
      </div>

      {evaluationError && (
        <div className="mail-inline-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{evaluationError}</span>
        </div>
      )}

      {/* 3-Pane Webmail Client */}
      <div
        className={`mail-workspace${mobileReadingOpen ? ' is-reading-mobile' : ''}`}
        data-testid="mail-workspace"
      >
        {/* Left Folders Sidebar — clean 1:1 binary mapping */}
        <aside className="mail-sidebar" aria-label="Foldery skrzynki">
          <button
            type="button"
            className={`mail-folder-btn${activeFolder === 'inbox' ? ' is-active' : ''}`}
            onClick={() => {
              setActiveFolder('inbox');
              setMobileReadingOpen(false);
            }}
            data-testid="folder-inbox"
          >
            <Inbox size={16} aria-hidden="true" />
            <span>Odebrane</span>
            {folderCounts.inbox > 0 && (
              <span className="mail-folder-badge is-primary">{folderCounts.inbox}</span>
            )}
          </button>

          <button
            type="button"
            className={`mail-folder-btn${activeFolder === 'accepted' ? ' is-active' : ''}`}
            onClick={() => {
              setActiveFolder('accepted');
              setMobileReadingOpen(false);
            }}
            data-testid="folder-accepted"
          >
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Zaakceptowane</span>
            {folderCounts.accepted > 0 && (
              <span className="mail-folder-badge is-safe">{folderCounts.accepted}</span>
            )}
          </button>

          <button
            type="button"
            className={`mail-folder-btn is-spam${activeFolder === 'reported' ? ' is-active' : ''}`}
            onClick={() => {
              setActiveFolder('reported');
              setMobileReadingOpen(false);
            }}
            data-testid="folder-reported"
          >
            <ShieldAlert size={16} aria-hidden="true" />
            <span>Zgłoszone</span>
            {folderCounts.reported > 0 && (
              <span className="mail-folder-badge is-danger">{folderCounts.reported}</span>
            )}
          </button>

          <div className="mail-sidebar-legend">
            <p>
              <strong>Dwie decyzje:</strong>
            </p>
            <p>
              <strong>Zaakceptuj</strong> — uznajesz wiadomość za bezpieczną.
            </p>
            <p>
              <strong>Zgłoś</strong> — uznajesz ją za próbę oszustwa lub spam.
            </p>
          </div>
        </aside>

        {/* Middle Email List Pane */}
        <section
          className="mail-list-pane"
          aria-label={`Lista wiadomości: ${FOLDER_LABELS[activeFolder]}`}
        >
          <div className="mail-list-head">
            <h3>{FOLDER_LABELS[activeFolder]}</h3>
            <span>{visibleEmails.length}</span>
          </div>

          {visibleEmails.length === 0 ? (
            <div className="mail-list-empty">
              {activeFolder === 'inbox' && allTriaged ? (
                <>
                  <CheckCircle2 size={28} aria-hidden="true" />
                  <strong>Skrzynka ogarnięta!</strong>
                  <p>Wszystkie wiadomości zostały ocenione. Możesz zobaczyć raport.</p>
                  <Button
                    size="small"
                    onClick={() => void handleFinishSession()}
                    disabled={evaluateMutation.isPending}
                  >
                    Sprawdź wynik
                  </Button>
                </>
              ) : activeFolder === 'inbox' && !allArrived ? (
                <>
                  <Loader2 size={22} className="mail-spin" aria-hidden="true" />
                  <strong>Pobieram kolejną wiadomość...</strong>
                  <p>Za chwilę pojawi się w Odebranych.</p>
                </>
              ) : (
                <>
                  <Inbox size={24} aria-hidden="true" />
                  <strong>Brak wiadomości</strong>
                  <p>Wiadomości przeniesione do tego folderu pojawią się tutaj.</p>
                </>
              )}
            </div>
          ) : (
            <div className="mail-list-items" role="listbox" aria-label="Wiadomości">
              {visibleEmails.map((sc) => {
                const isSelected = sc.id === selectedId;
                const isUnread = !readIds[sc.id];
                return (
                  <div
                    key={sc.id}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={0}
                    className={`mail-row${isSelected ? ' is-selected' : ''}${isUnread ? ' is-unread' : ''}`}
                    onClick={() => handleSelectEmail(sc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectEmail(sc.id);
                      }
                    }}
                    data-testid={`mail-row-${sc.id}`}
                  >
                    <div className="mail-row-top">
                      <span className="mail-row-sender">
                        {isUnread && (
                          <span className="mail-unread-dot" aria-label="Nieprzeczytana" />
                        )}
                        {sc.senderName}
                      </span>
                      <span className="mail-row-time">{sc.receivedAt || 'Teraz'}</span>
                    </div>
                    <div className="mail-row-subject">{sc.subject}</div>
                    <div className="mail-row-bottom">
                      <span className="mail-row-snippet">{getSnippet(sc.body)}</span>
                      {(sc.links.length > 0 || sc.attachments.length > 0) && (
                        <span className="mail-row-icons">
                          {sc.links.length > 0 && <Link2 size={13} aria-label="Zawiera link" />}
                          {sc.attachments.length > 0 && (
                            <Paperclip size={13} aria-label="Zawiera załącznik" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Reading Pane */}
        <section className="mail-reading-pane" aria-label="Podgląd wiadomości">
          {!selectedScenario ? (
            <div className="mail-reading-empty">
              <Inbox size={32} aria-hidden="true" />
              <h4>Wybierz wiadomość z listy</h4>
              <p>
                Kliknij dowolnego maila po lewej, aby sprawdzić nadawcę, podejrzeć adresy linków i
                wybrać decyzję.
              </p>
            </div>
          ) : (
            <>
              {/* Clean Binary Mail Action Toolbar */}
              <div className="mail-reading-toolbar" role="toolbar" aria-label="Akcje dla wiadomości">
                <button
                  type="button"
                  className="mail-mobile-back"
                  onClick={() => setMobileReadingOpen(false)}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Lista
                </button>

                <div className="mail-toolbar-group">
                  <button
                    type="button"
                    className={`mail-tool-btn is-safe${selectedFolder === 'accepted' ? ' is-active' : ''}`}
                    onClick={() => handleMoveEmail(selectedScenario.id, 'accepted', 'accept')}
                    data-testid="action-accept"
                    title="Oznacz wiadomość jako bezpieczną"
                  >
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>Zaakceptuj</span>
                  </button>

                  <button
                    type="button"
                    className={`mail-tool-btn is-danger${selectedFolder === 'reported' ? ' is-active' : ''}`}
                    onClick={() => handleMoveEmail(selectedScenario.id, 'reported', 'report')}
                    data-testid="action-report"
                    title="Zgłoś wiadomość jako podejrzaną lub próbę oszustwa"
                  >
                    <ShieldAlert size={15} aria-hidden="true" />
                    <span>Zgłoś</span>
                  </button>
                </div>

                {selectedFolder && selectedFolder !== 'inbox' && (
                  <div className="mail-toolbar-group">
                    <button
                      type="button"
                      className="mail-tool-btn"
                      onClick={() => handleMoveEmail(selectedScenario.id, 'inbox')}
                      data-testid="action-move-inbox"
                    >
                      <Inbox size={15} aria-hidden="true" />
                      <span>Cofnij do Odebranych</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Message Content */}
              <div className="mail-reading-body">
                <div className="mail-msg-header">
                  <div className="mail-msg-subject-row">
                    <h3>{selectedScenario.subject}</h3>
                    {selectedFolder && (
                      <span className={`mail-folder-pill is-${selectedFolder}`}>
                        {FOLDER_LABELS[selectedFolder]}
                      </span>
                    )}
                  </div>

                  <div className="mail-msg-sender-row">
                    <div className="mail-avatar" aria-hidden="true">
                      {getInitials(selectedScenario.senderName)}
                    </div>
                    <div className="mail-sender-meta">
                      <div className="mail-sender-top">
                        <strong>{selectedScenario.senderName}</strong>
                        <span className="mail-msg-date">
                          {selectedScenario.receivedAt || 'Dzisiaj'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="mail-sender-toggle"
                        onClick={() => {
                          setSenderOpen((prev) => !prev);
                          recordAction(selectedScenario.id, 'inspect-sender');
                        }}
                        aria-expanded={senderOpen}
                        data-testid="zone-sender"
                      >
                        <span>do mnie</span>
                        <ChevronDown
                          size={14}
                          className={senderOpen ? 'is-rotated' : undefined}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {senderOpen && (
                    <div className="mail-sender-popover" data-testid="sender-details">
                      <dl className="mail-meta-dl">
                        <div>
                          <dt>od:</dt>
                          <dd>
                            {selectedScenario.senderName}{' '}
                            <span className="sim-mono">&lt;{selectedScenario.senderEmail}&gt;</span>
                          </dd>
                        </div>
                        <div>
                          <dt>do:</dt>
                          <dd>{selectedScenario.recipient || 'ja@skrzynka.example.invalid'}</dd>
                        </div>
                        <div>
                          <dt>data:</dt>
                          <dd>{selectedScenario.receivedAt || 'Dzisiaj'}</dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>

                <div className="mail-msg-text">
                  {selectedScenario.body
                    .split(/\n{2,}/)
                    .map((block) => block.trim())
                    .filter(Boolean)
                    .map((paragraph, pIdx) => (
                      <p key={pIdx}>{paragraph}</p>
                    ))}
                </div>

                {selectedScenario.links.length > 0 && (
                  <div className="mail-links-block">
                    {selectedScenario.links.map((link, idx) => {
                      const isPinned = pinnedLinkIdx === idx;
                      const isClicked = clickedLinkIndices.includes(idx);
                      return (
                        <div key={`${link.url}-${idx}`} className="mail-link-row">
                          <button
                            type="button"
                            className={`mail-inline-link${isClicked ? ' is-clicked' : ''}`}
                            onMouseEnter={() => {
                              setHoveredLinkIdx(idx);
                              recordAction(selectedScenario.id, 'inspect-link');
                            }}
                            onMouseLeave={() =>
                              setHoveredLinkIdx((prev) => (prev === idx ? null : prev))
                            }
                            onFocus={() => {
                              setHoveredLinkIdx(idx);
                              recordAction(selectedScenario.id, 'inspect-link');
                            }}
                            onBlur={() =>
                              setHoveredLinkIdx((prev) => (prev === idx ? null : prev))
                            }
                            onClick={() => {
                              setPinnedLinkIdx(idx);
                              setClickedLinkIndices((prev) =>
                                prev.includes(idx) ? prev : [...prev, idx],
                              );
                              setClickNotice(
                                'Symulowane kliknięcie linku — żaden prawdziwy adres nie został otwarty.',
                              );
                              recordAction(selectedScenario.id, 'inspect-link');
                              recordAction(selectedScenario.id, 'click-link');
                            }}
                            data-testid={idx === 0 ? 'zone-link' : `zone-link-${idx}`}
                          >
                            {link.label}
                          </button>

                          <button
                            type="button"
                            className={`mail-inspect-url-btn${isPinned ? ' is-active' : ''}`}
                            onClick={() => {
                              setPinnedLinkIdx((prev) => (prev === idx ? null : idx));
                              recordAction(selectedScenario.id, 'inspect-link');
                            }}
                            aria-pressed={isPinned}
                            data-testid={idx === 0 ? 'inspect-link-url' : `inspect-link-url-${idx}`}
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>{isPinned ? 'Ukryj adres' : 'Podejrzyj adres'}</span>
                          </button>
                        </div>
                      );
                    })}
                    {clickNotice && (
                      <p className="mail-click-notice" role="status">
                        {clickNotice}
                      </p>
                    )}
                  </div>
                )}

                {selectedScenario.attachments.length > 0 && (
                  <div className="mail-attachments-block">
                    {selectedScenario.attachments.map((att, idx) => {
                      const isOpen = openAttachments.includes(idx);
                      return (
                        <div key={`${att.realName}-${idx}`} className="mail-att-group">
                          <button
                            type="button"
                            className="mail-att-tile"
                            onClick={() => {
                              setOpenAttachments((prev) =>
                                prev.includes(idx)
                                  ? prev.filter((item) => item !== idx)
                                  : [...prev, idx],
                              );
                              recordAction(selectedScenario.id, 'inspect-attachment');
                            }}
                            aria-expanded={isOpen}
                            data-testid={idx === 0 ? 'zone-attachment' : `zone-attachment-${idx}`}
                          >
                            <span className="mail-att-icon" aria-hidden="true">
                              <FileText size={17} />
                            </span>
                            <span className="mail-att-info">
                              <strong>{att.displayName}</strong>
                              <span>{att.size} · Podgląd metadanych</span>
                            </span>
                          </button>

                          {isOpen && (
                            <div className="mail-att-meta" data-testid="attachment-details">
                              <strong>Pełna nazwa pliku: </strong>
                              <span className="sim-mono">{att.realName}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Neutral Browser-style URL Preview Bar */}
              {activePreviewLink && (
                <div
                  className="mail-url-bar"
                  role="status"
                  aria-live="polite"
                  data-testid="link-preview"
                >
                  <Lock size={13} aria-hidden="true" />
                  <span className="sim-mono">{activePreviewLink.url}</span>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
