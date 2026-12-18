import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Info,
  Lock,
  RotateCcw,
} from 'lucide-react';
import {
  EmailViewer,
  type GmailActionType,
  type InspectionZone,
} from '@/components/EmailViewer';
import { CertificateSection } from '@/components/certificate-section';
import './certificate-section.css';
import { Badge, Button, Modal, ProgressBar } from '@/components/phishguard-ui';
import {
  GLOSSARY_TERMS,
  SUMMARY_CONTENT,
  TRAINING_EXERCISES,
  TRAINING_STEPS,
  getHighlightTargetForStep,
  type MicroStepExercise,
} from '@/data/trainingData';
import './TrainingModule.css';

const STORAGE_KEY = 'phishguard-training-progress-v1';
const VALID_ACTIONS = new Set<string>(['archive', 'report', 'delete', 'click-link', 'verify']);

interface TrainingProgress {
  stepIndex: number;
  senderInspected: boolean;
  linkInspected: boolean;
  decisions: Record<string, GmailActionType>;
  completed: boolean;
}

const DEFAULT_PROGRESS: TrainingProgress = {
  stepIndex: 0,
  senderInspected: false,
  linkInspected: false,
  decisions: {},
  completed: false,
};

function isExerciseCompleted(
  exerciseId: MicroStepExercise['id'],
  progress: Pick<TrainingProgress, 'senderInspected' | 'decisions'>,
): boolean {
  switch (exerciseId) {
    case 'sender':
      return progress.senderInspected;
    case 'link-report':
      return progress.decisions['link-report'] === 'report';
    case 'voice':
      return progress.decisions.voice === 'verify';
    case 'shadow-ai':
      return progress.decisions['shadow-ai'] === 'report';
  }
}

function hasCompletedAllExercises(
  progress: Pick<TrainingProgress, 'senderInspected' | 'decisions'>,
): boolean {
  return (
    isExerciseCompleted('sender', progress) &&
    isExerciseCompleted('link-report', progress) &&
    isExerciseCompleted('voice', progress) &&
    isExerciseCompleted('shadow-ai', progress)
  );
}

function loadTrainingProgress(): TrainingProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  const maxStep = TRAINING_STEPS.length - 1;
  const queryStepRaw = new URLSearchParams(window.location.search).get('krok');
  const queryStep =
    queryStepRaw !== null && /^\d+$/.test(queryStepRaw)
      ? Math.max(0, Math.min(maxStep, Number(queryStepRaw)))
      : null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return queryStep !== null
        ? { ...DEFAULT_PROGRESS, stepIndex: queryStep }
        : DEFAULT_PROGRESS;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return queryStep !== null
        ? { ...DEFAULT_PROGRESS, stepIndex: queryStep }
        : DEFAULT_PROGRESS;
    }

    const rawStepIndex = parsed.stepIndex;
    const storedStep =
      typeof rawStepIndex === 'number' && Number.isInteger(rawStepIndex)
        ? Math.max(0, Math.min(maxStep, rawStepIndex))
        : 0;
    const stepIndex = queryStep !== null ? queryStep : storedStep;

    const legacyZones =
      parsed.tutorialZones && typeof parsed.tutorialZones === 'object'
        ? (parsed.tutorialZones as Record<string, unknown>)
        : {};
    const senderInspected =
      typeof parsed.senderInspected === 'boolean'
        ? parsed.senderInspected
        : Boolean(legacyZones.sender);
    const linkInspected =
      typeof parsed.linkInspected === 'boolean'
        ? parsed.linkInspected
        : Boolean(legacyZones.link);

    const decisions: Record<string, GmailActionType> = {};
    if (parsed.decisions && typeof parsed.decisions === 'object') {
      for (const [key, value] of Object.entries(
        parsed.decisions as Record<string, unknown>,
      )) {
        if (typeof key === 'string' && typeof value === 'string' && VALID_ACTIONS.has(value)) {
          decisions[key] = value as GmailActionType;
        }
      }
    }

    const allDone = hasCompletedAllExercises({ senderInspected, decisions });
    const completed = Boolean(parsed.completed) && allDone;

    return {
      stepIndex,
      senderInspected,
      linkInspected,
      decisions,
      completed,
    };
  } catch {
    return queryStep !== null
      ? { ...DEFAULT_PROGRESS, stepIndex: queryStep }
      : DEFAULT_PROGRESS;
  }
}

function saveTrainingProgress(progress: TrainingProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Continue in-memory when storage is blocked
  }
}

function cancelSpeechSynthesis() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore browser errors
    }
  }
}

export function TrainingModule() {
  const [progress, setProgress] = useState<TrainingProgress>(() => loadTrainingProgress());
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveTrainingProgress(progress);
  }, [progress]);

  useEffect(() => {
    cancelSpeechSynthesis();
    return () => {
      cancelSpeechSynthesis();
    };
  }, [progress.stepIndex]);

  const currentStep = TRAINING_STEPS[progress.stepIndex] ?? TRAINING_STEPS[0];
  const activeExercise: MicroStepExercise | null =
    currentStep.id === 'summary' ? null : TRAINING_EXERCISES[currentStep.id];

  const progressPercent = Math.round(
    ((progress.stepIndex + 1) / TRAINING_STEPS.length) * 100,
  );

  const scrollStageIntoViewIfNeeded = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < 84) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const goToStep = (nextIndex: number) => {
    cancelSpeechSynthesis();
    const bounded = Math.max(0, Math.min(TRAINING_STEPS.length - 1, nextIndex));
    setProgress((prev) => {
      const allDone = hasCompletedAllExercises(prev);
      return {
        ...prev,
        stepIndex: bounded,
        completed:
          (prev.completed && allDone) ||
          (bounded === TRAINING_STEPS.length - 1 && allDone),
      };
    });
    scrollStageIntoViewIfNeeded();
  };

  const handleZoneActivate = (zone: InspectionZone) => {
    if (!activeExercise) return;
    if (activeExercise.id === 'sender' && zone === 'sender') {
      setProgress((prev) =>
        prev.senderInspected ? prev : { ...prev, senderInspected: true },
      );
    }
    if (activeExercise.id === 'link-report' && zone === 'link') {
      setProgress((prev) =>
        prev.linkInspected ? prev : { ...prev, linkInspected: true },
      );
    }
  };

  const handleActionSelect = (exerciseId: MicroStepExercise['id'], action: GmailActionType) => {
    setProgress((prev) => ({
      ...prev,
      decisions: {
        ...prev.decisions,
        [exerciseId]: action,
      },
    }));
  };

  const handleRestart = () => {
    cancelSpeechSynthesis();
    setProgress({
      ...DEFAULT_PROGRESS,
      completed: progress.completed,
    });
    scrollStageIntoViewIfNeeded();
  };

  const stepCompleted = activeExercise
    ? isExerciseCompleted(activeExercise.id, progress)
    : false;

  const selectedAction = activeExercise
    ? progress.decisions[activeExercise.id] ?? null
    : null;

  const activeOutcome = (() => {
    if (!activeExercise) return null;
    if (activeExercise.id === 'sender') {
      return progress.senderInspected ? activeExercise.senderOutcome ?? null : null;
    }
    if (selectedAction && activeExercise.actionOutcomes) {
      return activeExercise.actionOutcomes[selectedAction] ?? null;
    }
    return null;
  })();

  const highlightTarget = activeExercise
    ? getHighlightTargetForStep(activeExercise, progress.linkInspected, stepCompleted)
    : null;

  const taskBannerText = (() => {
    if (!activeExercise) return '';
    if (stepCompleted) return activeExercise.completedBannerText;
    if (
      activeExercise.id === 'link-report' &&
      progress.linkInspected &&
      activeExercise.taskAfterLinkHover
    ) {
      return activeExercise.taskAfterLinkHover;
    }
    return activeExercise.taskInstruction;
  })();

  const navHintText = (() => {
    if (!activeExercise || stepCompleted) return '';
    switch (activeExercise.id) {
      case 'sender':
        return 'Kliknij „do mnie ▾” przy nadawcy, aby przejść dalej.';
      case 'link-report':
        return 'Sprawdź link i kliknij „Zgłoś phishing”, aby przejść dalej.';
      case 'voice':
        return 'Kliknij „Weryfikuj kontakt” po prawej stronie, aby przejść dalej.';
      case 'shadow-ai':
        return 'Kliknij „Zgłoś phishing” na górnym pasku, aby przejść dalej.';
    }
  })();

  const canGoNext = activeExercise
    ? stepCompleted
    : progress.stepIndex < TRAINING_STEPS.length - 1;

  return (
    <div className="training-shell" ref={stageRef} data-testid="training-module">
      <div className="training-topbar">
        <div className="training-topbar-row">
          <div className="training-step-meta">
            <span className="training-step-count" data-testid="training-step-counter">
              Krok {progress.stepIndex + 1} z {TRAINING_STEPS.length}
            </span>
            <span className="training-step-name">{currentStep.label}</span>
            {progress.completed && <Badge variant="safe">Ukończono</Badge>}
          </div>

          <Button
            variant="secondary"
            size="small"
            onClick={() => setGlossaryOpen(true)}
            data-testid="button-open-glossary"
          >
            <BookOpen size={16} aria-hidden="true" />
            Słowniczek
          </Button>
        </div>

        <ProgressBar
          value={progressPercent}
          label={`Postęp szkolenia: krok ${progress.stepIndex + 1} z ${TRAINING_STEPS.length}`}
        />
      </div>

      <div className="training-stage">
        {activeExercise && (
          <>
            <div className="training-stage-head">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                {activeExercise.stepBadge}
              </div>
              <h3>{activeExercise.title}</h3>
            </div>

            <div
              className={`training-task-banner${stepCompleted ? ' is-done' : ''}`}
              role="status"
              aria-live="polite"
              data-testid={`task-banner-${activeExercise.id}`}
            >
              {stepCompleted && <CheckCircle2 size={18} aria-hidden="true" />}
              <span>{taskBannerText}</span>
            </div>

            <EmailViewer
              email={activeExercise.email}
              mode={activeExercise.id === 'sender' ? 'tutorial' : 'scenario'}
              highlightTarget={highlightTarget}
              activatedZones={{
                sender: activeExercise.id === 'sender' && progress.senderInspected,
                link: activeExercise.id === 'link-report' && progress.linkInspected,
              }}
              onZoneActivate={handleZoneActivate}
              selectedAction={activeExercise.id === 'sender' ? null : selectedAction}
              onGmailAction={
                activeExercise.id === 'sender'
                  ? undefined
                  : (action) => handleActionSelect(activeExercise.id, action)
              }
              onOpenGlossary={() => setGlossaryOpen(true)}
              showRedFlags={Boolean(activeOutcome)}
            />

            {activeOutcome && (
              <div
                className={`training-feedback is-${activeOutcome.tone}`}
                role="status"
                aria-live="polite"
                data-testid={`feedback-${activeExercise.id}`}
              >
                <div className="training-feedback-head">
                  {activeOutcome.tone === 'recommended' ? (
                    <CheckCircle2 size={18} aria-hidden="true" />
                  ) : (
                    <Info size={18} aria-hidden="true" />
                  )}
                  <span>{activeOutcome.verdictTitle}</span>
                </div>
                <p>{activeOutcome.feedback}</p>

                <ul className="training-flags-list">
                  {activeExercise.redFlagSummary.slice(0, 2).map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {currentStep.id === 'summary' &&
          (() => {
            const canReceiveCertificate = hasCompletedAllExercises(progress);
            const firstIncompleteStepIndex = !isExerciseCompleted('sender', progress)
              ? 0
              : !isExerciseCompleted('link-report', progress)
                ? 1
                : !isExerciseCompleted('voice', progress)
                  ? 2
                  : 3;

            return (
              <>
                <div className="training-stage-head">
                  <div className="eyebrow">
                    <span className="eyebrow-dot" />
                    {SUMMARY_CONTENT.eyebrow}
                  </div>
                  <h3>{SUMMARY_CONTENT.title}</h3>
                  <p className="training-theory">{SUMMARY_CONTENT.theory}</p>
                </div>

                <div className="training-summary-card" data-testid="training-summary">
                  <ul className="training-summary-list">
                    {SUMMARY_CONTENT.recapItems.map((item, idx) => (
                      <li key={idx}>
                        <CheckCircle2 size={18} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="training-summary-actions">
                    <Button href="/symulacja" data-testid="link-go-to-simulation">
                      {SUMMARY_CONTENT.nextCtaLabel} <ArrowRight size={18} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleRestart}
                      data-testid="button-restart-training"
                    >
                      <RotateCcw size={16} aria-hidden="true" />
                      {SUMMARY_CONTENT.restartLabel}
                    </Button>
                  </div>
                </div>

                {canReceiveCertificate ? (
                  <div
                    className="training-certificate-block"
                    id="certificate"
                    data-testid="training-certificate-unlocked"
                  >
                    <div className="training-stage-head">
                      <div className="eyebrow">
                        <span className="eyebrow-dot" />
                        Certyfikat ukończenia
                      </div>
                      <h3>Odbierz swój imienny certyfikat PhishGuard</h3>
                      <p className="training-theory">
                        Ukończyłeś wszystkie 4 ćwiczenia praktyczne. Wpisz imię i nazwisko, aby
                        wygenerować i pobrać certyfikat, który możesz dodać do swojego CV.
                      </p>
                    </div>
                    <CertificateSection />
                  </div>
                ) : (
                  <div
                    className="training-certificate-locked"
                    data-testid="training-certificate-locked"
                  >
                    <div className="training-certificate-locked-head">
                      <Lock size={20} aria-hidden="true" />
                      <strong>Certyfikat odblokuje się po ukończeniu 4 ćwiczeń</strong>
                    </div>
                    <p>
                      Wykonaj brakujące ćwiczenie ze szkolenia, aby wygenerować swój imienny
                      certyfikat PhishGuard.
                    </p>
                    <Button
                      size="small"
                      onClick={() => goToStep(firstIncompleteStepIndex)}
                      data-testid="button-go-to-incomplete-step"
                    >
                      Przejdź do brakującego ćwiczenia <ArrowRight size={16} aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </>
            );
          })()}

        <div className="training-footer-nav">
          {navHintText && (
            <span className="training-nav-hint" data-testid="training-nav-hint">
              {navHintText}
            </span>
          )}

          <div className="training-nav-buttons">
            <Button
              variant="secondary"
              size="small"
              onClick={() => goToStep(progress.stepIndex - 1)}
              disabled={progress.stepIndex === 0}
              data-testid="button-training-back"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Wstecz
            </Button>

            {progress.stepIndex < TRAINING_STEPS.length - 1 && (
              <Button
                size="small"
                onClick={() => goToStep(progress.stepIndex + 1)}
                disabled={!canGoNext}
                data-testid="button-training-next"
              >
                {currentStep.id === 'shadow-ai' ? 'Podsumowanie' : 'Dalej'}
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
        title="Słowniczek pojęć"
      >
        <p className="glossary-intro">
          Krótkie definicje bez żargonu. Otwarcie słowniczka nie przerywa ćwiczenia.
        </p>
        <div className="glossary-list" data-testid="glossary-list">
          {GLOSSARY_TERMS.map((entry) => (
            <div key={entry.id} className="glossary-item">
              <div className="glossary-item-head">
                <strong>{entry.term}</strong>
                <span className="glossary-tag">{entry.shortTag}</span>
              </div>
              <p>{entry.definition}</p>
              <span className="glossary-example">Przykład: {entry.example}</span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
