import { Fragment, useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  EmailViewer,
  type GmailActionType,
  type InspectionZone,
} from '@/components/EmailViewer';
import { Button, ProgressBar } from '@/components/phishguard-ui';
import {
  TERM_DEFINITIONS,
  TRAINING_STEPS,
  TRAINING_SUMMARY_LINES,
  type TrainingFeedback,
  type TrainingStep,
} from '@/data/trainingData';
import './TrainingModule.css';

const STORAGE_KEY = 'phishguard-training-progress-v1';
const STORAGE_VERSION = 2;
const VALID_ACTIONS = new Set<string>(['archive', 'report', 'delete', 'click-link', 'verify']);
const VALID_ZONES = new Set<string>(['sender', 'link', 'attachment', 'verify']);

interface TrainingProgress {
  version: number;
  stepIndex: number;
  view: 'step' | 'summary';
  inspectedZones: Record<string, InspectionZone[]>;
  inspectedAttachments: Record<string, number[]>;
  decisions: Record<string, GmailActionType>;
  deepfakeVerified: boolean;
  deepfakeReportedAfterVerify: boolean;
  completed: boolean;
}

const DEFAULT_PROGRESS: TrainingProgress = {
  version: STORAGE_VERSION,
  stepIndex: 0,
  view: 'step',
  inspectedZones: {},
  inspectedAttachments: {},
  decisions: {},
  deepfakeVerified: false,
  deepfakeReportedAfterVerify: false,
  completed: false,
};

function isStepDone(step: TrainingStep, progress: TrainingProgress): boolean {
  if (step.kind === 'inspect-zone') {
    const zones = progress.inspectedZones[step.id] ?? [];
    return Boolean(step.requiredZone && zones.includes(step.requiredZone));
  }
  if (step.kind === 'inspect-attachments') {
    const inspected = progress.inspectedAttachments[step.id] ?? [];
    const required = step.requiredAttachmentIndexes ?? [];
    return required.every((idx) => inspected.includes(idx));
  }
  if (step.kind === 'verify-then-report') {
    return progress.deepfakeVerified && progress.deepfakeReportedAfterVerify;
  }
  const decision = progress.decisions[step.id];
  return Boolean(step.recommendedAction && decision === step.recommendedAction);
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

    const parsed = JSON.parse(raw) as Partial<TrainingProgress> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return queryStep !== null
        ? { ...DEFAULT_PROGRESS, stepIndex: queryStep }
        : DEFAULT_PROGRESS;
    }

    // Safely migrate or reset legacy v1 progress payloads so old step indices never break the 9-step course
    if (parsed.version !== STORAGE_VERSION) {
      return queryStep !== null
        ? { ...DEFAULT_PROGRESS, stepIndex: queryStep }
        : DEFAULT_PROGRESS;
    }

    const storedStep =
      typeof parsed.stepIndex === 'number' &&
      Number.isInteger(parsed.stepIndex) &&
      parsed.stepIndex >= 0 &&
      parsed.stepIndex <= maxStep
        ? parsed.stepIndex
        : 0;

    const validStepIds = new Set(TRAINING_STEPS.map((s) => s.id));

    const inspectedZones: Record<string, InspectionZone[]> = {};
    if (parsed.inspectedZones && typeof parsed.inspectedZones === 'object') {
      for (const [stepId, list] of Object.entries(parsed.inspectedZones)) {
        if (validStepIds.has(stepId) && Array.isArray(list)) {
          inspectedZones[stepId] = list.filter(
            (z): z is InspectionZone => typeof z === 'string' && VALID_ZONES.has(z),
          );
        }
      }
    }

    const inspectedAttachments: Record<string, number[]> = {};
    if (parsed.inspectedAttachments && typeof parsed.inspectedAttachments === 'object') {
      for (const [stepId, list] of Object.entries(parsed.inspectedAttachments)) {
        if (validStepIds.has(stepId) && Array.isArray(list)) {
          const step = TRAINING_STEPS.find((item) => item.id === stepId);
          // Ignore removed files in older saves without resetting the course.
          const count = step?.email.attachments?.length ?? (step?.email.attachment ? 1 : 0);
          inspectedAttachments[stepId] = Array.from({ length: count }, (_, i) => i)
            .filter((i) => list.includes(i));
        }
      }
    }

    const decisions: Record<string, GmailActionType> = {};
    if (parsed.decisions && typeof parsed.decisions === 'object') {
      for (const [stepId, action] of Object.entries(parsed.decisions)) {
        if (validStepIds.has(stepId) && typeof action === 'string' && VALID_ACTIONS.has(action)) {
          decisions[stepId] = action as GmailActionType;
        }
      }
    }

    const deepfakeVerified = Boolean(parsed.deepfakeVerified);
    const deepfakeReportedAfterVerify =
      deepfakeVerified && Boolean(parsed.deepfakeReportedAfterVerify);

    const candidate: TrainingProgress = {
      version: STORAGE_VERSION,
      stepIndex: queryStep !== null ? queryStep : storedStep,
      view: 'step',
      inspectedZones,
      inspectedAttachments,
      decisions,
      deepfakeVerified,
      deepfakeReportedAfterVerify,
      completed: false,
    };

    const finalStep = TRAINING_STEPS[TRAINING_STEPS.length - 1];
    const finalPassed = isStepDone(finalStep, candidate);
    candidate.completed = Boolean(parsed.completed) && finalPassed;
    candidate.view =
      queryStep === null && parsed.view === 'summary' && finalPassed ? 'summary' : 'step';

    return candidate;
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

interface TermTooltipProps {
  label: string;
  definition: string;
}

function TermTooltip({ label, definition }: TermTooltipProps) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
        setPinned(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <span
      className="training-term-wrap"
      ref={wrapperRef}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        className="training-term-trigger"
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        onClick={() => {
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        data-testid={`term-tooltip-${label.toLowerCase().replace(/\s+/g, '-')}`}
      >
        {label}
      </button>
      {open && (
        <span
          role="tooltip"
          id={tooltipId}
          className="training-term-popover"
          data-testid="term-tooltip-popover"
        >
          {definition}
        </span>
      )}
    </span>
  );
}

function renderPromptWithTerms(text: string) {
  const parts = text.split(/(\{\{[^}]+\}\})/g);
  return parts.map((part, idx) => {
    const match = part.match(/^\{\{([^}|]+)(?:\|([^}]+))?\}\}$/);
    if (!match) {
      return <Fragment key={idx}>{part}</Fragment>;
    }
    const termKey = match[1];
    const displayLabel = match[2] ?? termKey;
    const definition = TERM_DEFINITIONS[termKey];
    if (!definition) {
      return <Fragment key={idx}>{displayLabel}</Fragment>;
    }
    return <TermTooltip key={idx} label={displayLabel} definition={definition} />;
  });
}

export function TrainingModule() {
  const [progress, setProgress] = useState<TrainingProgress>(() => loadTrainingProgress());
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    saveTrainingProgress(progress);
  }, [progress]);

  useEffect(() => {
    cancelSpeechSynthesis();
    return () => {
      cancelSpeechSynthesis();
    };
  }, [progress.stepIndex, progress.view]);

  const totalSteps = TRAINING_STEPS.length;
  const currentStep = TRAINING_STEPS[progress.stepIndex];
  const isSummary = progress.view === 'summary';
  const stepDone = isStepDone(currentStep, progress);

  const progressPercent = isSummary
    ? 100
    : Math.round(((progress.stepIndex + 1) / totalSteps) * 100);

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
    const bounded = Math.max(0, Math.min(totalSteps - 1, nextIndex));
    setProgress((prev) => ({
      ...prev,
      stepIndex: bounded,
      view: 'step',
    }));
    scrollStageIntoViewIfNeeded();
  };

  const goToSummary = () => {
    cancelSpeechSynthesis();
    setProgress((prev) => ({
      ...prev,
      view: 'summary',
      completed: true,
    }));
    scrollStageIntoViewIfNeeded();
  };

  const handleZoneActivate = (zone: InspectionZone) => {
    setProgress((prev) => {
      const existing = prev.inspectedZones[currentStep.id] ?? [];
      if (existing.includes(zone)) return prev;
      return {
        ...prev,
        inspectedZones: {
          ...prev.inspectedZones,
          [currentStep.id]: [...existing, zone],
        },
      };
    });
  };

  const handleAttachmentInspect = (index: number) => {
    setProgress((prev) => {
      const existing = prev.inspectedAttachments[currentStep.id] ?? [];
      if (existing.includes(index)) return prev;
      return {
        ...prev,
        inspectedAttachments: {
          ...prev.inspectedAttachments,
          [currentStep.id]: [...existing, index],
        },
      };
    });
  };

  const handleGmailAction = (action: GmailActionType) => {
    setProgress((prev) => {
      if (currentStep.kind === 'verify-then-report') {
        const nextVerified = prev.deepfakeVerified || action === 'verify';
        const nextReportedAfterVerify =
          prev.deepfakeReportedAfterVerify || (nextVerified && action === 'report');
        return {
          ...prev,
          deepfakeVerified: nextVerified,
          deepfakeReportedAfterVerify: nextReportedAfterVerify,
          decisions: {
            ...prev.decisions,
            [currentStep.id]: action,
          },
        };
      }

      return {
        ...prev,
        decisions: {
          ...prev.decisions,
          [currentStep.id]: action,
        },
      };
    });
  };

  const handleRestart = () => {
    cancelSpeechSynthesis();
    setProgress({ ...DEFAULT_PROGRESS });
    scrollStageIntoViewIfNeeded();
  };

  const selectedAction: GmailActionType | null = progress.decisions[currentStep.id] ?? null;

  const activeFeedback: TrainingFeedback | null = (() => {
    if (isSummary) return null;
    if (currentStep.kind === 'inspect-zone' || currentStep.kind === 'inspect-attachments') {
      return stepDone ? currentStep.inspectionFeedback ?? null : null;
    }
    if (currentStep.kind === 'verify-then-report') {
      if (progress.deepfakeVerified && progress.deepfakeReportedAfterVerify) {
        return currentStep.sequenceCompleteFeedback ?? null;
      }
      if (!selectedAction) return null;
      if (selectedAction === 'verify') {
        return currentStep.verifyFirstFeedback ?? null;
      }
      if (selectedAction === 'report' && !progress.deepfakeVerified) {
        return currentStep.reportBeforeVerifyFeedback ?? null;
      }
      return currentStep.actionOutcomes?.[selectedAction] ?? null;
    }
    if (!selectedAction) return null;
    return currentStep.actionOutcomes?.[selectedAction] ?? null;
  })();

  const inspectedAttachmentCount = (progress.inspectedAttachments[currentStep.id] ?? []).length;
  const requiredAttachmentCount = currentStep.requiredAttachmentIndexes?.length ?? 0;

  const activatedZonesRecord: Partial<Record<InspectionZone, boolean>> = {};
  for (const zone of progress.inspectedZones[currentStep.id] ?? []) {
    activatedZonesRecord[zone] = true;
  }

  const inspectionTarget = currentStep.kind === 'inspect-attachments'
    ? 'attachment' : currentStep.requiredZone;
  const highlight = !activeFeedback ? null
    : inspectionTarget ?? (selectedAction === 'click-link' || currentStep.id === 'shadow-ai'
      ? 'link' : 'sender');

  return (
    <div className="training-shell" ref={stageRef} data-testid="training-module">
      <div className="training-topbar">
        <div className="training-topbar-row">
          <span className="training-step-count" data-testid="training-step-counter">
            {isSummary ? 'Podsumowanie' : `Krok ${progress.stepIndex + 1} z ${totalSteps}`}
          </span>
          <span className="training-step-percent" aria-hidden="true">
            {progressPercent}%
          </span>
        </div>

        <ProgressBar
          value={progressPercent}
          label={
            isSummary
              ? 'Szkolenie ukończone'
              : `Postęp szkolenia: krok ${progress.stepIndex + 1} z ${totalSteps}`
          }
        />
      </div>

      <div className="training-stage">
        {!isSummary ? (
          <>
            <div className="training-prompt-bar">
              {currentStep.newMechanic && (
                <span className="training-mechanic-badge" data-testid="training-mechanic-badge">
                  <Sparkles size={14} aria-hidden="true" />
                  {currentStep.newMechanic}
                </span>
              )}
              <p className="training-prompt" data-testid="training-prompt">
                {renderPromptWithTerms(currentStep.prompt)}
              </p>
            </div>

            <EmailViewer
              key={currentStep.id}
              email={currentStep.email}
              training={{ highlight }}
              highlightTarget={!activeFeedback ? inspectionTarget : null}
              mode={
                currentStep.kind === 'inspect-zone' || currentStep.kind === 'inspect-attachments'
                  ? 'tutorial'
                  : 'scenario'
              }
              visibleTools={currentStep.visibleTools}
              visibleActions={currentStep.visibleActions}
              activatedZones={activatedZonesRecord}
              onZoneActivate={handleZoneActivate}
              onAttachmentInspect={handleAttachmentInspect}
              selectedAction={selectedAction}
              onGmailAction={handleGmailAction}
              hideInspectionHints
              hideDetailNotes
            />

            {activeFeedback && (
              <div
                className={`training-feedback is-${activeFeedback.tone}`}
                role="status"
                aria-live="polite"
                data-testid={`feedback-${currentStep.id}`}
              >
                <div className="training-feedback-head">
                  {activeFeedback.tone === 'risky' ? (
                    <AlertTriangle size={18} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={18} aria-hidden="true" />
                  )}
                  <span>{activeFeedback.verdictTitle}</span>
                </div>
                <p className="training-feedback-explanation">{activeFeedback.explanation}</p>
                <p className="training-feedback-explanation">
                  <strong>Zasada:</strong> {TRAINING_SUMMARY_LINES[progress.stepIndex]}
                </p>
              </div>
            )}

            <div className="training-footer-nav">
              {requiredAttachmentCount > 0 && (
                <span className="training-nav-hint" data-testid="training-nav-hint">
                  Załącznik: {inspectedAttachmentCount}/{requiredAttachmentCount}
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

                {progress.stepIndex < totalSteps - 1 ? (
                  <Button
                    size="small"
                    onClick={() => goToStep(progress.stepIndex + 1)}
                    disabled={!stepDone}
                    data-testid="button-training-next"
                  >
                    Dalej
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    size="small"
                    onClick={goToSummary}
                    disabled={!stepDone}
                    data-testid="button-training-finish"
                  >
                    Podsumowanie
                    <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="training-summary-card" data-testid="training-summary">
            <h2 className="training-summary-title">Wyćwiczone techniki obrony</h2>
            <ul className="training-summary-list">
              {TRAINING_SUMMARY_LINES.map((line, idx) => (
                <li key={idx}>
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="training-summary-actions">
              <Button href="/symulacja" data-testid="link-go-to-simulation">
                Przejdź do Testu <ArrowRight size={18} aria-hidden="true" />
              </Button>
              <Button
                variant="secondary"
                onClick={handleRestart}
                data-testid="button-restart-training"
              >
                <RotateCcw size={16} aria-hidden="true" />
                Powtórz szkolenie
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
