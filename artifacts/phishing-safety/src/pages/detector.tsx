import { useAnalyzeMessage } from '@workspace/api-client-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Eye, LoaderCircle, ScanSearch, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'wouter';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const SAMPLE = {
  subject: 'Pilne: miejsce w skrzynce pocztowej',
  body: 'Twoja skrzynka jest prawie pełna. Potwierdź konto w ciągu 2 godzin, aby nie stracić dostępu do nowych wiadomości. Użyj poniższego linku, aby sprawdzić skrzynkę.',
};

const schema = z.object({
  subject: z.string().max(2000, 'Temat może mieć maksymalnie 2000 znaków.'),
  body: z.string().min(1, 'Wpisz treść wiadomości do analizy.').max(20000, 'Treść wiadomości może mieć maksymalnie 20 000 znaków.'),
}).superRefine(({ subject, body }, context) => {
  if (!subject.trim() && !body.trim()) {
    context.addIssue({
      code: 'custom',
      message: 'Wpisz temat lub treść wiadomości.',
      path: ['body'],
    });
  }

  if (new TextEncoder().encode(`${subject}\n\n${body}`).length > 48 * 1024) {
    context.addIssue({
      code: 'custom',
      message: 'Łączny rozmiar tekstu nie może przekraczać 48 KB.',
      path: ['body'],
    });
  }
});

type FormValues = z.infer<typeof schema>;

const ERROR_MESSAGES: Record<string, string> = {
  invalid_request: 'Nie udało się przyjąć wiadomości. Sprawdź tekst i spróbuj ponownie.',
  input_too_large: 'Wiadomość jest za duża do analizy. Skróć temat lub treść i spróbuj ponownie.',
  model_unavailable: 'Detektor jest chwilowo niedostępny. Spróbuj ponownie za chwilę.',
  overloaded: 'Detektor jest teraz zajęty. Poczekaj chwilę i spróbuj ponownie.',
  analysis_timeout: 'Analiza trwała zbyt długo. Spróbuj ponownie.',
};

const SCORE_LABELS = {
  legitimate: 'Wiarygodna',
  spam: 'Spam',
  fraud: 'Oszustwo',
} as const;

function getFriendlyError(error: unknown) {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'error' in data) {
      const code = (data as { error?: unknown }).error;
      if (typeof code === 'string' && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
    }
  }
  return 'Nie udało się teraz przeanalizować wiadomości. Spróbuj ponownie.';
}

export default function Detector() {
  const analysis = useAnalyzeMessage();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { subject: SAMPLE.subject, body: SAMPLE.body },
  });

  function submit(values: FormValues) {
    analysis.reset();
    analysis.mutate({ data: { subject: values.subject, body: values.body } });
  }

  function fillSample() {
    form.reset(SAMPLE);
    analysis.reset();
  }

  const result = analysis.data;

  return (
    <div className="page-shell detector-shell">
      <header className="topbar">
        <nav className="container nav-wrap detector-nav" aria-label="Nawigacja główna">
          <Link className="brand" href="/" aria-label="PhishGuard — strona główna" data-testid="link-detector-home">
            <span className="brand-mark"><Eye size={21} strokeWidth={2.2} /></span>
            <span>PhishGuard</span>
          </Link>
          <Link className="detector-home-link" href="/" data-testid="link-back-home"><ArrowLeft size={15} /> Wróć do szkolenia</Link>
        </nav>
      </header>

      <main className="detector-main">
        <div className="container detector-wrap">
          <div className="detector-intro">
            <div className="eyebrow">Test detektora tekstu</div>
            <h1 className="display">Sprawdź wiadomość.<br /><em>Zobacz sygnały.</em></h1>
            <p>Wpisz temat i treść wiadomości e-mail, aby zobaczyć ocenę klasyfikatora tekstu. To praktyczne narzędzie, a nie werdykt o tym, kto wysłał wiadomość.</p>
          </div>

          <div className="detector-layout">
            <section className="detector-panel detector-form-panel" aria-labelledby="detector-form-title">
              <div className="detector-panel-heading">
                <div className="detector-icon"><ScanSearch size={19} /></div>
                <div>
                  <div className="eyebrow">Treść wiadomości</div>
                  <h2 id="detector-form-title">Co sugeruje jej treść?</h2>
                </div>
              </div>
              <div className="detector-privacy" data-testid="notice-data-handling">
                <ShieldAlert size={17} />
                <p>Tekst jest przetwarzany przez API aplikacji i nie jest zapisywany. Wysyłamy tylko temat i treść wiadomości.</p>
              </div>

              <Form {...form}>
                <form className="detector-form" onSubmit={form.handleSubmit(submit)} noValidate>
                  <FormField
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <FormItem>
                        <div className="detector-label-row">
                          <FormLabel>Temat <span>(opcjonalnie)</span></FormLabel>
                          <span className="detector-count" data-testid="text-subject-count">{field.value.length} / 2,000</span>
                        </div>
                        <FormControl>
                          <Input {...field} maxLength={2000} placeholder="Np. Pilne: miejsce w skrzynce pocztowej" data-testid="input-message-subject" />
                        </FormControl>
                        <FormDescription>Analizujemy tylko temat — nie sprawdzamy nadawcy ani adresu.</FormDescription>
                        <FormMessage data-testid="error-subject" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="body"
                    render={({ field }) => (
                      <FormItem>
                        <div className="detector-label-row">
                          <FormLabel>Treść wiadomości</FormLabel>
                          <span className="detector-count" data-testid="text-body-count">{field.value.length.toLocaleString()} / 20,000</span>
                        </div>
                        <FormControl>
                          <Textarea {...field} maxLength={20000} rows={9} placeholder="Wklej lub wpisz treść wiadomości…" data-testid="input-message-body" />
                        </FormControl>
                        <FormDescription>Pole wymagane. Jeśli chcesz, usuń dane osobowe przed testem.</FormDescription>
                        <FormMessage data-testid="error-body" />
                      </FormItem>
                    )}
                  />
                  <div className="detector-actions">
                    <Button type="submit" disabled={analysis.isPending} className="detector-submit" data-testid="button-analyze-message">
                      {analysis.isPending ? <><LoaderCircle className="detector-spinner" size={16} /> Analizowanie tekstu…</> : <>Analizuj wiadomość <ArrowRight size={16} /> </>}
                    </Button>
                    <Button type="button" variant="outline" className="detector-sample" onClick={fillSample} disabled={analysis.isPending} data-testid="button-fill-sample">
                      Wstaw przykład
                    </Button>
                  </div>
                </form>
              </Form>
            </section>

            <section className="detector-panel detector-result-panel" aria-labelledby="detector-result-title" aria-live="polite">
              <div className="detector-panel-heading result-heading">
                <div className="detector-icon result-icon"><ArrowRight size={19} /></div>
                <div>
                  <div className="eyebrow">Wynik analizy</div>
                  <h2 id="detector-result-title">Ocena klasyfikatora</h2>
                </div>
              </div>
              {analysis.isPending && (
                <div className="detector-status is-loading" role="status" data-testid="status-analysis-loading">
                  <span className="loading-mark"><LoaderCircle size={18} /></span>
                  <div><strong>Analizujemy treść wiadomości</strong><p>Model ocenia podany temat i treść.</p></div>
                </div>
              )}
              {analysis.isError && !analysis.isPending && (
                <div className="detector-status is-error" role="alert" data-testid="status-analysis-error">
                  <strong>Nie udało się ukończyć analizy</strong>
                  <p>{getFriendlyError(analysis.error)}</p>
                </div>
              )}
              {!result && !analysis.isPending && !analysis.isError && (
                <div className="detector-empty" data-testid="status-analysis-empty">
                  <span className="empty-rule"></span>
                  <p>Wynik pojawi się tutaj po analizie.</p>
                  <span className="empty-caption">Trzy surowe oceny · szczegóły modelu · liczba tokenów</span>
                </div>
              )}
              {result && (
                <div className="detector-result" data-testid="result-analysis">
                  <div className="score-list" aria-label="Surowe oceny klas">
                    {(['legitimate', 'spam', 'fraud'] as const).map((label) => (
                      <div className="score-row" key={label} data-testid={`score-${label}`}>
                        <span>{SCORE_LABELS[label]}</span><strong>{result.scores[label]}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="score-explainer" data-testid="text-score-note">To su surowe oceny modelu, a nie pewny werdykt ani skalibrowany poziom ryzyka. Model klasyfikuje wyłącznie tekst — nie weryfikuje nadawcy, adresów, linków ani domen.</p>
                  <div className="result-meta">
                    <div className="meta-item model-item"><span>Model</span><strong data-testid="text-model-id">{result.modelId}</strong></div>
                    <div className="meta-item revision-item"><span>Wersja</span><strong data-testid="text-model-revision">{result.modelRevision}</strong></div>
                    <div className="meta-item"><span>Tokeny wejściowe</span><strong data-testid="text-input-tokens">{result.inputTokens}</strong></div>
                    <div className="meta-item"><span>Tokeny ocenione</span><strong data-testid="text-evaluated-tokens">{result.evaluatedTokens}</strong></div>
                    <div className="meta-item"><span>Skrócono tekst</span><strong data-testid="text-truncated">{result.truncated ? 'Tak' : 'Nie'}</strong></div>
                  </div>
                  {result.truncated && <p className="truncation-note" data-testid="notice-truncated">W oknie wejściowym modelu zmieścił się tylko początek wiadomości.</p>}
                </div>
              )}
            </section>
          </div>

          <div className="detector-bottom-note">
            <span className="bottom-dot"></span>
            <p>Potraktuj wynik jako jedną ze wskazówek. Jeśli wiadomość prosi o działanie, potwierdź ją zaufanym kanałem.</p>
            <Link href="/" data-testid="link-detector-learning">Wróć do szkolenia <ArrowRight size={14} /></Link>
          </div>
        </div>
      </main>
      <footer className="footer detector-footer">
        <div className="container footer-row">
          <Link className="brand" href="/" data-testid="link-detector-footer-home"><span className="brand-mark"><Eye size={20} strokeWidth={2.2} /></span><span>PhishGuard</span></Link>
          <span>Klasyfikator tekstu do nauki i testów.</span>
        </div>
      </footer>
    </div>
  );
}
