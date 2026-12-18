import { useAnalyzeMessage } from '@workspace/api-client-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, LoaderCircle, ScanSearch, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'wouter';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const SAMPLE = {
  subject: 'Action needed: mailbox storage',
  body: 'Your mailbox is almost full. Confirm your account within 2 hours to avoid losing access to new messages. Use the link below to review your mailbox.',
};

const schema = z.object({
  subject: z.string().max(2000, 'Subject must be 2,000 characters or fewer.'),
  body: z.string().min(1, 'Enter some message text to analyze.').max(20000, 'Message body must be 20,000 characters or fewer.'),
}).superRefine(({ subject, body }, context) => {
  if (!subject.trim() && !body.trim()) {
    context.addIssue({
      code: 'custom',
      message: 'Enter a subject or message body.',
      path: ['body'],
    });
  }

  if (new TextEncoder().encode(`${subject}\n\n${body}`).length > 48 * 1024) {
    context.addIssue({
      code: 'custom',
      message: 'The combined text must be 48 KB or less.',
      path: ['body'],
    });
  }
});

type FormValues = z.infer<typeof schema>;

const ERROR_MESSAGES: Record<string, string> = {
  invalid_request: 'The message could not be accepted. Check the text and try again.',
  input_too_large: 'This message is too large to analyze. Shorten the subject or body and try again.',
  model_unavailable: 'The detector is temporarily unavailable. Please try again shortly.',
  overloaded: 'The detector is busy right now. Wait a moment, then try again.',
  analysis_timeout: 'The analysis took too long to finish. Please try again.',
};

function getFriendlyError(error: unknown) {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'error' in data) {
      const code = (data as { error?: unknown }).error;
      if (typeof code === 'string' && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
    }
  }
  return 'We could not analyze this message right now. Please try again.';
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
        <nav className="container nav-wrap detector-nav" aria-label="Main navigation">
          <Link className="brand" href="/" aria-label="PhishGuard home" data-testid="link-detector-home">
            <span className="brand-mark"><ScanSearch size={18} strokeWidth={2.2} /></span>
            <span>PhishGuard</span>
          </Link>
          <Link className="detector-home-link" href="/" data-testid="link-back-home"><ArrowLeft size={15} /> Back to the learning page</Link>
        </nav>
      </header>

      <main className="detector-main">
        <div className="container detector-wrap">
          <div className="detector-intro">
            <div className="eyebrow">Text-only detector test</div>
            <h1 className="display">Try a message.<br /><em>See the signal.</em></h1>
            <p>Submit an email subject and body to see how the text classifier scores it. This is a practical test surface, not a verdict about who sent the message.</p>
          </div>

          <div className="detector-layout">
            <section className="detector-panel detector-form-panel" aria-labelledby="detector-form-title">
              <div className="detector-panel-heading">
                <div className="detector-icon"><ScanSearch size={19} /></div>
                <div>
                  <div className="eyebrow">Message input</div>
                  <h2 id="detector-form-title">What does the text suggest?</h2>
                </div>
              </div>
              <div className="detector-privacy" data-testid="notice-data-handling">
                <ShieldAlert size={17} />
                <p>Text is processed by the app’s API for this analysis and is not saved. Only subject and body text are sent.</p>
              </div>

              <Form {...form}>
                <form className="detector-form" onSubmit={form.handleSubmit(submit)} noValidate>
                  <FormField
                    control={form.control}
                    name="subject"
                    render={({ field }) => (
                      <FormItem>
                        <div className="detector-label-row">
                          <FormLabel>Subject <span>(optional)</span></FormLabel>
                          <span className="detector-count" data-testid="text-subject-count">{field.value.length} / 2,000</span>
                        </div>
                        <FormControl>
                          <Input {...field} maxLength={2000} placeholder="For example: Action needed: mailbox storage" data-testid="input-message-subject" />
                        </FormControl>
                        <FormDescription>Subject text only; no sender or address is checked.</FormDescription>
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
                          <FormLabel>Message body</FormLabel>
                          <span className="detector-count" data-testid="text-body-count">{field.value.length.toLocaleString()} / 20,000</span>
                        </div>
                        <FormControl>
                          <Textarea {...field} maxLength={20000} rows={9} placeholder="Paste or type the message text here…" data-testid="input-message-body" />
                        </FormControl>
                        <FormDescription>Required. Remove personal details before testing if you prefer.</FormDescription>
                        <FormMessage data-testid="error-body" />
                      </FormItem>
                    )}
                  />
                  <div className="detector-actions">
                    <Button type="submit" disabled={analysis.isPending} className="detector-submit" data-testid="button-analyze-message">
                      {analysis.isPending ? <><LoaderCircle className="detector-spinner" size={16} /> Analyzing text…</> : <>Analyze message <ArrowRight size={16} /> </>}
                    </Button>
                    <Button type="button" variant="outline" className="detector-sample" onClick={fillSample} disabled={analysis.isPending} data-testid="button-fill-sample">
                      Fill sample
                    </Button>
                  </div>
                </form>
              </Form>
            </section>

            <section className="detector-panel detector-result-panel" aria-labelledby="detector-result-title" aria-live="polite">
              <div className="detector-panel-heading result-heading">
                <div className="detector-icon result-icon"><ArrowRight size={19} /></div>
                <div>
                  <div className="eyebrow">Analysis output</div>
                  <h2 id="detector-result-title">The classifier’s read</h2>
                </div>
              </div>
              {analysis.isPending && (
                <div className="detector-status is-loading" role="status" data-testid="status-analysis-loading">
                  <span className="loading-mark"><LoaderCircle size={18} /></span>
                  <div><strong>Reading the message text</strong><p>The model is evaluating the submitted subject and body.</p></div>
                </div>
              )}
              {analysis.isError && !analysis.isPending && (
                <div className="detector-status is-error" role="alert" data-testid="status-analysis-error">
                  <strong>Analysis couldn’t be completed</strong>
                  <p>{getFriendlyError(analysis.error)}</p>
                </div>
              )}
              {!result && !analysis.isPending && !analysis.isError && (
                <div className="detector-empty" data-testid="status-analysis-empty">
                  <span className="empty-rule"></span>
                  <p>Your result will appear here after analysis.</p>
                  <span className="empty-caption">Three raw class scores · model details · token counts</span>
                </div>
              )}
              {result && (
                <div className="detector-result" data-testid="result-analysis">
                  <div className="score-list" aria-label="Raw class scores">
                    {(['legitimate', 'spam', 'fraud'] as const).map((label) => (
                      <div className="score-row" key={label} data-testid={`score-${label}`}>
                        <span>{label}</span><strong>{result.scores[label]}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="score-explainer" data-testid="text-score-note">Raw model scores, not a certainty or a calibrated risk rating. The model classifies message text only; it does not verify senders, addresses, links, or domains.</p>
                  <div className="result-meta">
                    <div className="meta-item model-item"><span>Model</span><strong data-testid="text-model-id">{result.modelId}</strong></div>
                    <div className="meta-item revision-item"><span>Revision</span><strong data-testid="text-model-revision">{result.modelRevision}</strong></div>
                    <div className="meta-item"><span>Input tokens</span><strong data-testid="text-input-tokens">{result.inputTokens}</strong></div>
                    <div className="meta-item"><span>Evaluated tokens</span><strong data-testid="text-evaluated-tokens">{result.evaluatedTokens}</strong></div>
                    <div className="meta-item"><span>Text truncated</span><strong data-testid="text-truncated">{result.truncated ? 'Yes' : 'No'}</strong></div>
                  </div>
                  {result.truncated && <p className="truncation-note" data-testid="notice-truncated">Only the beginning of the message fit in the model’s input window.</p>}
                </div>
              )}
            </section>
          </div>

          <div className="detector-bottom-note">
            <span className="bottom-dot"></span>
            <p>Use the result as one clue. If a message asks you to act, verify it through a trusted route.</p>
            <Link href="/" data-testid="link-detector-learning">Back to the learning page <ArrowRight size={14} /></Link>
          </div>
        </div>
      </main>
      <footer className="footer detector-footer">
        <div className="container footer-row">
          <Link className="brand" href="/" data-testid="link-detector-footer-home"><span className="brand-mark"><ScanSearch size={17} /></span><span>PhishGuard</span></Link>
          <span>A text classifier for learning and testing.</span>
        </div>
      </footer>
    </div>
  );
}
