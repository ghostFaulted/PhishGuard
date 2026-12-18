import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  EmailViewer,
  type GmailActionType,
  type GuidedCoachmark,
  type InspectionZone,
} from '@/components/EmailViewer';
import { CertificateSection } from '@/components/certificate-section';
import './certificate-section.css';
import { Badge, Button, Modal, ProgressBar } from '@/components/phishguard-ui';
import {
  BEC_SCENARIO,
  BUSINESS_RULES_CONTENT,
  GLOSSARY_TERMS,
  INTRO_CONTENT,
  SHADOW_AI_SCENARIO,
  SUMMARY_CONTENT,
  TRAINING_STEPS,
  TUTORIAL_CONTENT,
  VOICE_SCENARIO,
  type ScenarioData,
} from '@/data/trainingData';
import './TrainingModule.css';

const STORAGE_KEY = 'phishguard-training-progress-v1';
const ALL_TUTORIAL_ZONES: InspectionZone[] = ['sender', 'link', 'attachment', 'verify'];
const VALID_ACTIONS = new Set<string>(['archive', 'report', 'delete', 'click-link', 'verify']);
const REQUIRED_SCENARIO_IDS = [
  BEC_SCENARIO.id,
  VOICE_SCENARIO.id,
  SHADOW_AI_SCENARIO.id,
] as const;

function hasCompletedAllRequiredExercises(
  tutorialZones: Record<InspectionZone, boolean>,
  decisions: Record<string, GmailActionType>,
): boolean {
  const zonesDone = ALL_TUTORIAL_ZONES.every((zone) => Boolean(tutorialZones[zone]));
  const scenariosDone = REQUIRED_SCENARIO_IDS.every((id) => Boolean(decisions[id]));
  return zonesDone && scenariosDone;
}

interface TrainingProgress {
  stepIndex: number;
  tutorialZones: Record<InspectionZone, boolean>;
  decisions: Record<string, GmailActionType>;
  checkedRules: string[];
  completed: boolean;
}

const DEFAULT_PROGRESS: TrainingProgress = {
  stepIndex: 0,
  tutorialZones: {
    sender: false,
    link: false,
    attachment: false,
    verify: false,
  },
  decisions: {},
  checkedRules: [],
  completed: false,
};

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
    const parsed = JSON.parse(raw) as Partial<TrainingProgress>;
    if (!parsed || typeof parsed !== 'object') {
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
    const stepIndex = queryStep !== null ? queryStep : storedStep;

    const rawZones =
      parsed.tutorialZones && typeof parsed.tutorialZones === 'object'
        ? parsed.tutorialZones
        : {};
    const tutorialZones: Record<InspectionZone, boolean> = {
      sender: Boolean((rawZones as Record<string, unknown>).sender),
      link: Boolean((rawZones as Record<string, unknown>).link),
      attachment: Boolean((rawZones as Record<string, unknown>).attachment),
      verify: Boolean((rawZones as Record<string, unknown>).verify),
    };

    const decisions: Record<string, GmailActionType> = {};
    if (parsed.decisions && typeof parsed.decisions === 'object') {
      for (const [key, value] of Object.entries(parsed.decisions)) {
        if (typeof key === 'string' && typeof value === 'string' && VALID_ACTIONS.has(value)) {
          decisions[key] = value as GmailActionType;
        }
      }
    }

    const checkedRules = Array.isArray(parsed.checkedRules)
      ? parsed.checkedRules.filter((item): item is string => typeof item === 'string')
      : [];

    const allExercisesDone = hasCompletedAllRequiredExercises(tutorialZones, decisions);
    const completed = Boolean(parsed.completed) && allExercisesDone;

    return {
      stepIndex,
      tutorialZones,
      decisions,
      checkedRules,
      completed,
    };
  } catch {
    return DEFAULT_PROGRESS;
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

  const currentStep = TRAINING_STEPS[progress.stepIndex];
  const completedZonesCount = ALL_TUTORIAL_ZONES.filter(
    (zone) => progress.tutorialZones[zone],
  ).length;
  const allTutorialZonesDone = completedZonesCount === ALL_TUTORIAL_ZONES.length;

  const nextTutorialZone = ALL_TUTORIAL_ZONES.find(
    (zone) => !progress.tutorialZones[zone],
  );

  const activeCoachmark: GuidedCoachmark | null =
    currentStep.id === 'tutorial' && nextTutorialZone
      ? {
          zone: nextTutorialZone,
          stepNumber: completedZonesCount + 1,
          totalSteps: ALL_TUTORIAL_ZONES.length,
          hint: TUTORIAL_CONTENT.coachmarks[nextTutorialZone],
        }
      : null;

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
      const allDone = hasCompletedAllRequiredExercises(prev.tutorialZones, prev.decisions);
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
    setProgress((prev) => {
      if (prev.tutorialZones[zone]) return prev;
      return {
        ...prev,
        tutorialZones: {
          ...prev.tutorialZones,
          [zone]: true,
        },
      };
    });
  };

  const handleActionSelect = (scenarioId: string, action: GmailActionType) => {
    setProgress((prev) => ({
      ...prev,
      decisions: {
        ...prev.decisions,
        [scenarioId]: action,
      },
    }));
  };

  const handleRuleToggle = (ruleId: string) => {
    setProgress((prev) => {
      const exists = prev.checkedRules.includes(ruleId);
      const checkedRules = exists
        ? prev.checkedRules.filter((id) => id !== ruleId)
        : [...prev.checkedRules, ruleId];
      return { ...prev, checkedRules };
    });
  };

  const handleRestart = () => {
    cancelSpeechSynthesis();
    setProgress({
      ...DEFAULT_PROGRESS,
      completed: progress.completed,
    });
    scrollStageIntoViewIfNeeded();
  };

  const activeScenario: ScenarioData | null =
    currentStep.id === 'bec'
      ? BEC_SCENARIO
      : currentStep.id === 'voice'
        ? VOICE_SCENARIO
        : currentStep.id === 'shadow-ai'
          ? SHADOW_AI_SCENARIO
          : null;

  const selectedAction = activeScenario
    ? progress.decisions[activeScenario.id] ?? null
    : null;

  const selectedOutcome =
    activeScenario && selectedAction
      ? activeScenario.actionOutcomes[selectedAction]
      : null;

  const canGoNext = (() => {
    if (currentStep.id === 'tutorial') return allTutorialZonesDone;
    if (activeScenario) return Boolean(selectedOutcome);
    return progress.stepIndex < TRAINING_STEPS.length - 1;
  })();

  const navHintText = (() => {
    if (currentStep.id === 'tutorial' && !allTutorialZonesDone) {
      return `Pozostało ${ALL_TUTORIAL_ZONES.length - completedZonesCount} z 4 kroków instruktażu.`;
    }
    if (activeScenario && !selectedOutcome) {
      return 'Wykonaj akcję w skrzynce (górny pasek, prawy panel lub link), aby przejść dalej.';
    }
    return '';
  })();

  return (
    <div className="training-shell" ref={stageRef} data-testid="training-module">
      <div className="training-topbar">
        <div className="training-topbar-row">
          <div className="training-step-meta">
            <span className="training-step-count" data-testid="training-step-counter">
              Ekran {progress.stepIndex + 1} z {TRAINING_STEPS.length}
            </span>
            <span className="training-step-name">{currentStep.label}</span>
            {progress.completed && (
              <Badge variant="safe">Ukończono</Badge>
            )}
          </div>

          <Button
            variant="secondary"
            size="small"
            onClick={() => setGlossaryOpen(true)}
            data-testid="button-open-glossary"
          >
            <BookOpen size={16} aria-hidden="true" />? Słowniczek
          </Button>
        </div>

        <ProgressBar
          value={progressPercent}
          label={`Postęp szkolenia: ekran ${progress.stepIndex + 1} z ${TRAINING_STEPS.length}`}
        />
      </div>

      <div className="training-stage">
        {currentStep.id === 'intro' && (
          <>
            <div className="training-stage-head">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                {INTRO_CONTENT.eyebrow}
              </div>
              <h3>{INTRO_CONTENT.title}</h3>
              <p className="training-theory">{INTRO_CONTENT.theory}</p>
            </div>

            <div className="training-reassurance">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>{INTRO_CONTENT.reassurance}</span>
            </div>

            <div className="training-examples-grid" aria-label={INTRO_CONTENT.examplesHeading}>
              {INTRO_CONTENT.examples.map((example) => (
                <article key={example.id} className="training-example-card">
                  <span className="training-example-label">{example.label}</span>
                  <h4>{example.title}</h4>
                  <p>{example.description}</p>
                </article>
              ))}
            </div>
          </>
        )}

        {currentStep.id === 'tutorial' && (
          <>
            <div className="training-stage-head">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                {TUTORIAL_CONTENT.stepBadge}
              </div>
              <h3>{TUTORIAL_CONTENT.title}</h3>
              <p className="training-theory">{TUTORIAL_CONTENT.theory}</p>
            </div>

            <div className="training-zones-status" role="status" aria-live="polite">
              <strong>
                {allTutorialZonesDone
                  ? TUTORIAL_CONTENT.unlockedHint
                  : `Sprawdzono ${completedZonesCount} z 4 elementów`}
              </strong>
              <div className="training-zones-chips">
                {ALL_TUTORIAL_ZONES.map((zone) => {
                  const done = progress.tutorialZones[zone];
                  return (
                    <span
                      key={zone}
                      className={`training-zone-chip${done ? ' is-done' : ''}`}
                      data-testid={`chip-zone-${zone}`}
                    >
                      {done && <Check size={13} aria-hidden="true" />}
                      {TUTORIAL_CONTENT.zoneLabels[zone]}
                    </span>
                  );
                })}
              </div>
            </div>

            <EmailViewer
              email={TUTORIAL_CONTENT.email}
              mode="tutorial"
              activeCoachmark={activeCoachmark}
              activatedZones={progress.tutorialZones}
              onZoneActivate={handleZoneActivate}
              onOpenGlossary={() => setGlossaryOpen(true)}
              showRedFlags={allTutorialZonesDone}
            />
          </>
        )}

        {activeScenario && (
          <>
            <div className="training-stage-head">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                {activeScenario.stepBadge}
              </div>
              <h3>{activeScenario.title}</h3>
              <p className="training-theory">{activeScenario.theory}</p>
            </div>

            <EmailViewer
              email={activeScenario.email}
              mode="scenario"
              selectedAction={selectedAction}
              onGmailAction={(action) => handleActionSelect(activeScenario.id, action)}
              onOpenGlossary={() => setGlossaryOpen(true)}
              showRedFlags={Boolean(selectedOutcome)}
            />

            {selectedOutcome && (
              <div
                className={`training-feedback is-${selectedOutcome.tone}`}
                role="status"
                aria-live="polite"
                data-testid={`feedback-${activeScenario.id}`}
              >
                <div className="training-feedback-head">
                  {selectedOutcome.tone === 'risky' ? (
                    <AlertTriangle size={19} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={19} aria-hidden="true" />
                  )}
                  <span>{selectedOutcome.verdictTitle}</span>
                </div>
                <p>{selectedOutcome.feedback}</p>

                <div className="training-flags-heading">Kluczowe sygnały:</div>
                <ul className="training-flags-list">
                  {activeScenario.redFlagSummary.map((flag, idx) => (
                    <li key={idx}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {currentStep.id === 'business-rules' && (
          <>
            <div className="training-stage-head">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                {BUSINESS_RULES_CONTENT.stepBadge}
              </div>
              <h3>{BUSINESS_RULES_CONTENT.title}</h3>
              <p className="training-theory">{BUSINESS_RULES_CONTENT.theory}</p>
            </div>

            <div className="training-rules-list" aria-label={BUSINESS_RULES_CONTENT.checklistHint}>
              {BUSINESS_RULES_CONTENT.rules.map((rule) => {
                const checked = progress.checkedRules.includes(rule.id);
                return (
                  <label
                    key={rule.id}
                    className={`training-rule-item${checked ? ' is-checked' : ''}`}
                    data-testid={`rule-${rule.id}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleRuleToggle(rule.id)}
                    />
                    <div>
                      <strong>{rule.title}</strong>
                      <p>{rule.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </>
        )}

        {currentStep.id === 'summary' && (() => {
          const canReceiveCertificate = hasCompletedAllRequiredExercises(
            progress.tutorialZones,
            progress.decisions,
          );
          const firstIncompleteStepIndex = !allTutorialZonesDone
            ? 1
            : !progress.decisions[BEC_SCENARIO.id]
              ? 2
              : !progress.decisions[VOICE_SCENARIO.id]
                ? 3
                : 4;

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
                <div className="training-certificate-block" id="certificate" data-testid="training-certificate-unlocked">
                  <div className="training-stage-head">
                    <div className="eyebrow">
                      <span className="eyebrow-dot" />
                      Certyfikat ukończenia
                    </div>
                    <h3>Odbierz swój imienny certyfikat PhishGuard</h3>
                    <p className="training-theory">
                      Ukończyłeś wszystkie ćwiczenia i scenariusze testowe. Wpisz imię i nazwisko, aby wygenerować i pobrać certyfikat, który możesz dodać do swojego CV.
                    </p>
                  </div>
                  <CertificateSection />
                </div>
              ) : (
                <div className="training-certificate-locked" data-testid="training-certificate-locked">
                  <div className="training-certificate-locked-head">
                    <Lock size={20} aria-hidden="true" />
                    <strong>Certyfikat jest zablokowany do ukończenia testu</strong>
                  </div>
                  <p>
                    Aby wpisać swoje imię i nazwisko oraz wygenerować certyfikat PhishGuard, przejdź wszystkie 4 elementy instruktażu oraz odpowiedz na wszystkie 3 scenariusze testowe.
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
                {currentStep.id === 'business-rules' ? 'Zakończ' : 'Dalej'}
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
        <p style={{ marginBottom: 14 }}>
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
