import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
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
import {
  SIMULATION_ATTEMPTS_STORAGE_KEY,
  formatNextAttemptUnlock,
  readSimulationAttempts,
  recordSimulationAttempt,
  type SimulationAttemptStatus,
} from '@/lib/simulation-attempts';
import './SimulationModule.css';

const DEFAULT_SESSION_SIZE = 10;
const CERTIFICATE_PASS_PERCENT = 60;
const INITIAL_ARRIVED_COUNT = 2;
const MAX_INBOX_CONCURRENT = 3; // 1 being read + at most 2 waiting

type MailFolder = 'inbox' | 'accepted' | 'reported';
type ReviewFilter = 'all' | 'incorrect' | 'correct';
const DIFFICULTY_ORDER: SimulationPlayableScenario['difficulty'][] = [
  'beginner',
  'intermediate',
  'advanced',
];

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
  return 'Wartościowy trening. Przejrzyj poniższe wyjaśnienia i uruchom kolejny test, zwracając uwagę na adres nadawcy i linki.';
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
  const [completionRunKey, setCompletionRunKey] = useState<string | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [reviewSelectedId, setReviewSelectedId] = useState<string | null>(null);
  const [reviewMobileOpen, setReviewMobileOpen] = useState(false);
  const [attemptStatus, setAttemptStatus] = useState<SimulationAttemptStatus>(() =>
    readSimulationAttempts(),
  );

  const stageRef = useRef<HTMLDivElement>(null);

  const isBlockedByLimit = !evaluationResult && attemptStatus.isLimitReached;

  useEffect(() => {
    const syncAttempts = () => {
      setAttemptStatus(readSimulationAttempts());
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SIMULATION_ATTEMPTS_STORAGE_KEY) {
        syncAttempts();
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', syncAttempts);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', syncAttempts);
    };
  }, []);

  useEffect(() => {
    if (!attemptStatus.isLimitReached || attemptStatus.nextAvailableAt === null) {
      return;
    }

    const delayMs = Math.min(
      Math.max(1000, attemptStatus.nextAvailableAt - Date.now() + 250),
      2_147_483_647,
    );
    const timer = window.setTimeout(() => {
      setAttemptStatus(readSimulationAttempts());
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [attemptStatus.isLimitReached, attemptStatus.nextAvailableAt]);

  const sessionQuery = useGetSimulationSession(
    { count: DEFAULT_SESSION_SIZE },
    {
      query: {
        queryKey: ['simulation-session', sessionSeed],
        enabled: !isBlockedByLimit,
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

  const scenariosById = useMemo(
    () => new Map(scenarios.map((scenario) => [scenario.id, scenario])),
    [scenarios],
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
      const nextAttemptStatus = recordSimulationAttempt();
      const nextRunKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `sim-run-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      setAttemptStatus(nextAttemptStatus);
      setCompletionRunKey(nextRunKey);
      setEvaluationResult(result);
      setReviewFilter('all');
      setReviewSelectedId(result.items[0]?.scenarioId ?? null);
      setReviewMobileOpen(false);
      scrollToStage();
    } catch {
      setEvaluationError(
        'Nie udało się ocenić skrzynki. Sprawdź połączenie i spróbuj ponownie.',
      );
    }
  }, [allTriaged, evaluateMutation, getFolder, scenarios, scrollToStage]);

  const handleStartNewSession = useCallback(() => {
    const latestAttempts = readSimulationAttempts();
    setAttemptStatus(latestAttempts);
    if (latestAttempts.isLimitReached) {
      return;
    }

    setArrivedCount(0);
    setActiveFolder('inbox');
    setSelectedId(null);
    setMobileReadingOpen(false);
    setFoldersById({});
    setReadIds({});
    setActionHistory({});
    setEvaluationResult(null);
    setCompletionRunKey(null);
    setEvaluationError(null);
    setReviewFilter('all');
    setReviewSelectedId(null);
    setReviewMobileOpen(false);
    evaluateMutation.reset();
    setSessionSeed((prev) => prev + 1);
    scrollToStage();
  }, [evaluateMutation, scrollToStage]);

  const nextUnlockLabel =
    attemptStatus.nextAvailableAt !== null
      ? formatNextAttemptUnlock(attemptStatus.nextAvailableAt)
      : null;

  // Daily attempt limit reached before starting a new session
  if (isBlockedByLimit) {
    return (
      <div className="sim-shell" ref={stageRef} data-testid="simulation-limit-reached">
        <div className="sim-state-card is-limit">
          <div className="sim-state-top">
            <span className="sim-state-icon is-limit" aria-hidden="true">
              <Clock size={24} />
            </span>
            <span className="sim-attempts-badge is-exhausted" data-testid="simulation-attempts-pill">
              Pozostałe próby: {attemptStatus.remainingAttempts}/{attemptStatus.maxAttempts}
            </span>
          </div>
          <h3>Wykorzystano dzienny limit prób</h3>
          <p>
            W ciągu ostatnich 24 godzin ukończono już wszystkie {attemptStatus.maxAttempts} dostępne
            sesje testu skrzynki. Limit ogranicza wielokrotne powtarzanie testu na chybił trafił i
            pomaga zachować wiarygodność certyfikatu.
          </p>
          {nextUnlockLabel && (
            <div className="sim-limit-unlock" data-testid="simulation-next-unlock">
              <Clock size={16} aria-hidden="true" />
              <span>
                Kolejna próba odblokuje się: <strong>{nextUnlockLabel}</strong>
              </span>
            </div>
          )}
          <div className="sim-state-actions">
            <Button href="/szkolenie" data-testid="link-limit-training">
              Przejdź do szkolenia
            </Button>
            <Button href="/sprawdz-maila" variant="secondary">
              Sprawdź podejrzanego maila
            </Button>
          </div>
        </div>
      </div>
    );
  }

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
          <h3>Nie udało się otworzyć testu</h3>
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

  // Summary / Inline Inbox Review view
  if (evaluationResult) {
    const incorrectCount = evaluationResult.items.filter((item) => !item.isCorrect).length;
    const correctCount = evaluationResult.correctCount;
    const difficultyBreakdown = DIFFICULTY_ORDER.map((difficulty) => {
      const matching = evaluationResult.items.filter((item) => item.difficulty === difficulty);
      return {
        difficulty,
        label: DIFFICULTY_LABELS[difficulty],
        total: matching.length,
        correct: matching.filter((item) => item.isCorrect).length,
      };
    }).filter((entry) => entry.total > 0);

    const indexedItems = evaluationResult.items.map((item, originalIndex) => ({
      item,
      originalIndex,
    }));

    const filteredItems = indexedItems.filter(({ item }) => {
      if (reviewFilter === 'incorrect') return !item.isCorrect;
      if (reviewFilter === 'correct') return item.isCorrect;
      return true;
    });

    const activeReviewIndex = filteredItems.findIndex(
      ({ item }) => item.scenarioId === reviewSelectedId,
    );
    const activeEntry =
      activeReviewIndex >= 0 ? filteredItems[activeReviewIndex] : filteredItems[0] ?? null;
    const activePosition = activeReviewIndex >= 0 ? activeReviewIndex : activeEntry ? 0 : -1;
    const prevEntry = activePosition > 0 ? filteredItems[activePosition - 1] : null;
    const nextEntry =
      activePosition >= 0 && activePosition < filteredItems.length - 1
        ? filteredItems[activePosition + 1]
        : null;

    const handleChangeReviewFilter = (nextFilter: ReviewFilter) => {
      setReviewFilter(nextFilter);
      const matching = indexedItems.filter(({ item }) => {
        if (nextFilter === 'incorrect') return !item.isCorrect;
        if (nextFilter === 'correct') return item.isCorrect;
        return true;
      });
      if (!matching.some(({ item }) => item.scenarioId === reviewSelectedId)) {
        setReviewSelectedId(matching[0]?.item.scenarioId ?? null);
      }
      setReviewMobileOpen(false);
    };

    const handleSelectReviewItem = (scenarioId: string) => {
      setReviewSelectedId(scenarioId);
      setReviewMobileOpen(true);
    };

    const selectedItem = activeEntry?.item ?? null;
    const selectedOriginalIndex = activeEntry?.originalIndex ?? 0;
    const originalScenario = selectedItem ? scenariosById.get(selectedItem.scenarioId) ?? null : null;
    const selectedActions = selectedItem ? actionHistory[selectedItem.scenarioId] ?? [] : [];
    const selectedFinalFolder = selectedItem ? getFolder(selectedItem.scenarioId) : 'inbox';
    const clickedSuspiciousLink = Boolean(
      selectedItem &&
        selectedActions.includes('click-link') &&
        selectedItem.verdict === 'suspicious',
    );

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
            <div
              className="sim-difficulty-breakdown"
              aria-label="Wyniki według poziomu trudności"
              data-testid="simulation-difficulty-breakdown"
            >
              {difficultyBreakdown.map((entry) => (
                <div
                  key={entry.difficulty}
                  className={`sim-diff-pill${entry.correct === entry.total ? ' is-perfect' : ''}`}
                  data-testid={`difficulty-stat-${entry.difficulty}`}
                >
                  <span className="sim-diff-label">{entry.label}</span>
                  <strong className="sim-diff-score">
                    {entry.correct}/{entry.total}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="sim-summary-actions-col">
            <div className="sim-summary-actions">
              <Button
                onClick={handleStartNewSession}
                disabled={attemptStatus.isLimitReached}
                data-testid="button-restart-simulation"
              >
                <RotateCcw size={17} aria-hidden="true" />
                Nowa sesja skrzynki
              </Button>
              <Button href="/szkolenie" variant="secondary">
                Powtórz szkolenie
              </Button>
            </div>
            <p
              className={`sim-attempts-caption${attemptStatus.isLimitReached ? ' is-exhausted' : ''}`}
              data-testid="simulation-results-attempts"
            >
              <Clock size={14} aria-hidden="true" />
              {attemptStatus.isLimitReached ? (
                <span>
                  Wykorzystano limit {attemptStatus.maxAttempts}/{attemptStatus.maxAttempts} prób
                  w ciągu 24 godz.
                  {nextUnlockLabel ? ` Kolejna próba: ${nextUnlockLabel}.` : ''} Nadal możesz
                  przejrzeć wyniki i odebrać certyfikat.
                </span>
              ) : (
                <span>
                  Pozostałe próby (24h):{' '}
                  <strong>
                    {attemptStatus.remainingAttempts}/{attemptStatus.maxAttempts}
                  </strong>
                </span>
              )}
            </p>
          </div>
        </section>

        <section className="sim-review-section" aria-labelledby="sim-review-heading">
          <div className="sim-section-head">
            <h3 id="sim-review-heading">Przegląd ocenionych wiadomości</h3>
            <p>
              Wybierz wiadomość z listy po lewej, aby porównać oryginalną treść z oceną, swoimi
              działaniami i wskazówkami.
            </p>
          </div>

          <div
            className={`sim-review-workspace${reviewMobileOpen ? ' is-reading-mobile' : ''}`}
            data-testid="simulation-review-inbox"
          >
            {/* Left Filterable List Pane */}
            <aside className="sim-review-list-pane" aria-label="Lista ocenionych wiadomości">
              <div className="sim-review-filters" role="tablist" aria-label="Filtruj wiadomości">
                <button
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === 'all'}
                  className={`sim-filter-tab${reviewFilter === 'all' ? ' is-active' : ''}`}
                  onClick={() => handleChangeReviewFilter('all')}
                  data-testid="review-filter-all"
                >
                  <span>Wszystkie</span>
                  <span className="sim-filter-count">{evaluationResult.items.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === 'incorrect'}
                  className={`sim-filter-tab is-incorrect${reviewFilter === 'incorrect' ? ' is-active' : ''}`}
                  onClick={() => handleChangeReviewFilter('incorrect')}
                  data-testid="review-filter-incorrect"
                >
                  <span>Błędne</span>
                  <span className="sim-filter-count">{incorrectCount}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === 'correct'}
                  className={`sim-filter-tab is-correct${reviewFilter === 'correct' ? ' is-active' : ''}`}
                  onClick={() => handleChangeReviewFilter('correct')}
                  data-testid="review-filter-correct"
                >
                  <span>Trafne</span>
                  <span className="sim-filter-count">{correctCount}</span>
                </button>
              </div>

              {filteredItems.length === 0 ? (
                <div className="sim-review-list-empty">
                  <CheckCircle2 size={26} aria-hidden="true" />
                  <strong>
                    {reviewFilter === 'incorrect'
                      ? 'Brak błędnych decyzji!'
                      : 'Brak wiadomości w tym filtrze'}
                  </strong>
                  <p>
                    {reviewFilter === 'incorrect'
                      ? 'Wszystkie wiadomości zostały ocenione trafnie.'
                      : 'Przełącz filtr na Wszystkie, aby przejrzeć pełną listę.'}
                  </p>
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => handleChangeReviewFilter('all')}
                  >
                    Pokaż wszystkie
                  </Button>
                </div>
              ) : (
                <div
                  className="sim-review-list-items"
                  role="listbox"
                  aria-label="Ocenione wiadomości"
                >
                  {filteredItems.map(({ item, originalIndex }) => {
                    const isSelected = selectedItem?.scenarioId === item.scenarioId;
                    return (
                      <button
                        key={item.scenarioId}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`sim-review-row ${item.isCorrect ? 'is-correct' : 'is-incorrect'}${isSelected ? ' is-selected' : ''}`}
                        onClick={() => handleSelectReviewItem(item.scenarioId)}
                        data-testid={`review-item-${originalIndex}`}
                      >
                        <div className="sim-review-row-top">
                          <span className="sim-review-row-badges">
                            <span
                              className={`sim-row-status ${item.isCorrect ? 'is-correct' : 'is-incorrect'}`}
                            >
                              {item.isCorrect ? (
                                <CheckCircle2 size={13} aria-hidden="true" />
                              ) : (
                                <XCircle size={13} aria-hidden="true" />
                              )}
                              {item.isCorrect ? 'Trafna' : 'Błędna'}
                            </span>
                            <span className="sim-row-diff">
                              {DIFFICULTY_LABELS[item.difficulty]}
                            </span>
                          </span>
                          <span className="sim-review-row-num">#{originalIndex + 1}</span>
                        </div>
                        <div className="sim-review-row-sender">{item.senderName}</div>
                        <div className="sim-review-row-subject">{item.subject}</div>
                        <div className="sim-review-row-verdict">
                          {item.isCorrect ? (
                            <span>Ocena: {VERDICT_LABELS[item.verdict]}</span>
                          ) : (
                            <span>
                              Twoja: {VERDICT_LABELS[item.playerDecision]} · Prawidłowa:{' '}
                              {VERDICT_LABELS[item.verdict]}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Right Reading + Feedback Pane */}
            <section
              className="sim-review-reading-pane"
              aria-label="Podgląd wiadomości i ocena"
              data-testid="review-reading-pane"
            >
              {!selectedItem ? (
                <div className="mail-reading-empty">
                  <Inbox size={32} aria-hidden="true" />
                  <h4>Wybierz wiadomość do przeglądu</h4>
                  <p>Kliknij dowolną pozycję na liście, aby zobaczyć oryginalny e-mail i wyjaśnienie.</p>
                </div>
              ) : (
                <>
                  <div className="sim-review-toolbar">
                    <div className="sim-review-toolbar-left">
                      <button
                        type="button"
                        className="mail-mobile-back"
                        onClick={() => setReviewMobileOpen(false)}
                        data-testid="review-mobile-back"
                      >
                        <ArrowLeft size={16} aria-hidden="true" />
                        Lista
                      </button>

                      <div className="sim-review-nav">
                        <button
                          type="button"
                          className="mail-tool-btn"
                          onClick={() => prevEntry && setReviewSelectedId(prevEntry.item.scenarioId)}
                          disabled={!prevEntry}
                          data-testid="review-prev"
                          aria-label="Poprzednia wiadomość"
                        >
                          <ChevronLeft size={15} aria-hidden="true" />
                          <span>Poprzednia</span>
                        </button>
                        <span className="sim-review-pos" data-testid="review-position">
                          {activePosition + 1} / {filteredItems.length}
                        </span>
                        <button
                          type="button"
                          className="mail-tool-btn"
                          onClick={() => nextEntry && setReviewSelectedId(nextEntry.item.scenarioId)}
                          disabled={!nextEntry}
                          data-testid="review-next"
                          aria-label="Następna wiadomość"
                        >
                          <span>Następna</span>
                          <ChevronRight size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="sim-review-outcome">
                      {selectedItem.isCorrect ? (
                        <span className="sim-outcome-pill is-correct">
                          <CheckCircle2 size={15} aria-hidden="true" />
                          Trafna decyzja
                        </span>
                      ) : (
                        <span className="sim-outcome-pill is-incorrect">
                          <XCircle size={15} aria-hidden="true" />
                          Błędna decyzja
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="sim-review-body">
                    {/* Original Email Snapshot */}
                    <article
                      className="sim-review-email-card"
                      aria-label="Oryginalna wiadomość e-mail"
                      data-testid="review-original-email"
                    >
                      <div className="sim-review-email-meta">
                        <span className="sim-review-index">
                          Wiadomość {selectedOriginalIndex + 1} z {evaluationResult.total} ·{' '}
                          {selectedItem.category} · {DIFFICULTY_LABELS[selectedItem.difficulty]}
                        </span>
                        <h4>{selectedItem.subject}</h4>
                        <div className="sim-review-email-sender">
                          <div className="mail-avatar" aria-hidden="true">
                            {getInitials(selectedItem.senderName)}
                          </div>
                          <div className="sim-review-sender-lines">
                            <div className="sim-review-sender-top">
                              <strong>{selectedItem.senderName}</strong>
                              {originalScenario?.receivedAt && (
                                <span className="mail-msg-date">{originalScenario.receivedAt}</span>
                              )}
                            </div>
                            <div className="sim-review-sender-addr">
                              <span className="sim-mono">&lt;{selectedItem.senderEmail}&gt;</span>
                              {originalScenario?.recipient && (
                                <span className="sim-review-recipient">
                                  {' '}
                                  · Do: {originalScenario.recipient}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {originalScenario && (
                        <div className="mail-msg-text sim-review-email-body">
                          {originalScenario.body
                            .split(/\n{2,}/)
                            .map((block) => block.trim())
                            .filter(Boolean)
                            .map((paragraph, pIdx) => (
                              <p key={pIdx}>{paragraph}</p>
                            ))}
                        </div>
                      )}

                      {originalScenario &&
                        (originalScenario.links.length > 0 ||
                          originalScenario.attachments.length > 0) && (
                          <div className="sim-review-email-extras">
                            {originalScenario.links.map((link, lIdx) => (
                              <span
                                key={`${link.url}-${lIdx}`}
                                className="sim-review-inline-chip"
                              >
                                <Link2 size={13} aria-hidden="true" />
                                <span>{link.label}</span>
                              </span>
                            ))}
                            {originalScenario.attachments.map((att, aIdx) => (
                              <span
                                key={`${att.realName}-${aIdx}`}
                                className="sim-review-inline-chip"
                              >
                                <Paperclip size={13} aria-hidden="true" />
                                <span>
                                  {att.displayName} ({att.size})
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                    </article>

                    {/* Structured Evaluation Feedback */}
                    <div className="sim-review-feedback" data-testid="review-feedback-panel">
                      <div className="sim-verdict-compare">
                        <div className="sim-verdict-box">
                          <span>Twoja decyzja ({FOLDER_LABELS[selectedFinalFolder]}):</span>
                          <Badge variant={selectedItem.playerDecision}>
                            {VERDICT_LABELS[selectedItem.playerDecision]}
                          </Badge>
                        </div>
                        <div className="sim-verdict-box">
                          <span>Prawidłowa ocena:</span>
                          <Badge variant={selectedItem.verdict}>
                            {VERDICT_LABELS[selectedItem.verdict]}
                          </Badge>
                        </div>
                      </div>

                      <div className="sim-review-block">
                        <h5>Twoje działania</h5>
                        {selectedActions.length > 0 ? (
                          <div className="sim-action-chips">
                            {selectedActions.map((actionKey) => (
                              <span
                                key={actionKey}
                                className={`sim-action-chip${actionKey === 'click-link' && selectedItem.verdict === 'suspicious' ? ' is-risky' : ''}`}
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

                      {selectedItem.senderExplanation && (
                        <div className="sim-review-block">
                          <h5>Analiza nadawcy</h5>
                          <p>{selectedItem.senderExplanation}</p>
                        </div>
                      )}

                      {selectedItem.links.length > 0 && (
                        <div className="sim-review-block">
                          <h5>Linki w wiadomości (nieaktywne)</h5>
                          <ul className="sim-meta-details-list">
                            {selectedItem.links.map((link, lIdx) => (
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

                      {selectedItem.attachments.length > 0 && (
                        <div className="sim-review-block">
                          <h5>Załączniki w wiadomości (nieaktywne)</h5>
                          <ul className="sim-meta-details-list">
                            {selectedItem.attachments.map((att, aIdx) => (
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

                      {selectedItem.clues.length > 0 && (
                        <div className="sim-review-block">
                          <h5>
                            {selectedItem.isCorrect ? 'Kluczowe sygnały' : 'Przeoczone sygnały'}
                          </h5>
                          <ul className="sim-clues-list">
                            {selectedItem.clues.map((clue, cIdx) => (
                              <li key={`${clue.title}-${cIdx}`}>
                                <strong>{clue.title}:</strong> {clue.explanation}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {selectedItem.tips.length > 0 && (
                        <div className="sim-review-block">
                          <h5>Wskazówki na przyszłość</h5>
                          <ul className="sim-tips-list">
                            {selectedItem.tips.map((tip, tIdx) => (
                              <li key={tIdx}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </section>

        <section
          className="sim-certificate-section"
          id="simulation-certificate"
          aria-labelledby="sim-cert-heading"
          data-testid="simulation-certificate-section"
        >
          {(() => {
            const requiredCorrect = Math.ceil(
              (evaluationResult.total * CERTIFICATE_PASS_PERCENT) / 100,
            );
            const passedForCertificate =
              evaluationResult.scorePercent >= CERTIFICATE_PASS_PERCENT;

            if (!passedForCertificate) {
              return (
                <div className="sim-cert-locked" data-testid="simulation-certificate-locked">
                  <div className="sim-section-head">
                    <div className="eyebrow">
                      <span className="eyebrow-dot" />
                      Warunki uzyskania certyfikatu
                    </div>
                    <h3 id="sim-cert-heading">
                      <Lock size={20} aria-hidden="true" /> Certyfikat dostępny od{' '}
                      {CERTIFICATE_PASS_PERCENT}% trafnych decyzji
                    </h3>
                    <p>
                      Certyfikat przyznajemy po ocenieniu wszystkich {evaluationResult.total}{' '}
                      wiadomości z wynikiem min. {requiredCorrect}/{evaluationResult.total} (
                      {CERTIFICATE_PASS_PERCENT}%). Twój wynik: {evaluationResult.correctCount}/
                      {evaluationResult.total} ({evaluationResult.scorePercent}%).
                    </p>
                  </div>
                  <div className="sim-state-actions">
                    <Button
                      onClick={handleStartNewSession}
                      disabled={attemptStatus.isLimitReached}
                      data-testid="button-retry-for-certificate"
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      Spróbuj ponownie
                    </Button>
                    {attemptStatus.isLimitReached && (
                      <Button href="/szkolenie" variant="secondary">
                        Powtórz szkolenie
                      </Button>
                    )}
                  </div>
                  {attemptStatus.isLimitReached && (
                    <p
                      className="sim-attempts-caption is-exhausted"
                      data-testid="simulation-cert-limit-notice"
                    >
                      <Clock size={14} aria-hidden="true" />
                      <span>
                        Wykorzystano limit {attemptStatus.maxAttempts} prób w ciągu 24 godz.
                        {nextUnlockLabel ? ` Kolejna próba odblokuje się ${nextUnlockLabel}.` : ''}
                      </span>
                    </p>
                  )}
                </div>
              );
            }

            return (
              <>
                <div className="sim-section-head">
                  <div className="eyebrow">
                    <span className="eyebrow-dot" />
                    Certyfikat ukończenia
                  </div>
                  <h3 id="sim-cert-heading">
                    <Award size={22} aria-hidden="true" /> Odbierz certyfikat ukończenia testu
                  </h3>
                  <p>
                    Warunek spełniony: oceniono wszystkie {evaluationResult.total} wiadomości z
                    wynikiem {evaluationResult.correctCount}/{evaluationResult.total} (
                    {evaluationResult.scorePercent}%, próg: min. {CERTIFICATE_PASS_PERCENT}%).
                    Wpisz imię i nazwisko i wystaw certyfikat, aby pobrać go jako PNG, zapisać jako
                    PDF lub dodać do LinkedIn.
                  </p>
                </div>
                <CertificateSection
                  key={completionRunKey ?? 'simulation-run'}
                  runKey={completionRunKey ?? undefined}
                  courseTitle="Praktyczny test skrzynki e-mail PhishGuard"
                  description="Wpisz imię i nazwisko i kliknij „Wystaw certyfikat”, aby odblokować pobieranie PNG, zapis do PDF oraz dodanie do LinkedIn."
                  confirmationLead="pomyślnie ukończył(a)"
                />
              </>
            );
          })()}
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
          <span
            className="mail-attempts-pill"
            data-testid="simulation-attempts-pill"
            title="Limit ukończonych sesji testu w ciągu ostatnich 24 godzin"
          >
            <Clock size={13} aria-hidden="true" />
            Pozostałe próby: {attemptStatus.remainingAttempts}/{attemptStatus.maxAttempts}
          </span>
          <span className="mail-cert-pill" data-testid="simulation-cert-terms">
            <Award size={13} aria-hidden="true" />
            Certyfikat od {CERTIFICATE_PASS_PERCENT}% ({Math.ceil((scenarios.length * CERTIFICATE_PASS_PERCENT) / 100)}/{scenarios.length})
          </span>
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
              <strong>Zaakceptuj</strong> — bezpieczna.
            </p>
            <p>
              <strong>Zgłoś</strong> — phishing lub spam.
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
