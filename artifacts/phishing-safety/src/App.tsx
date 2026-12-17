import { type ReactNode } from 'react';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { ArrowDownRight, ArrowRight, CircleHelp, Eye, Fingerprint, ShieldCheck, Users, Zap } from 'lucide-react';
import {
  Route,
  Switch,
  useLocation,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

function Home() {
  const [choice, setChoice] = useState<'open' | 'verify' | null>(null);
  const feedback = choice === 'verify'
    ? 'Good instinct. A familiar name is not proof. Check the sender address through a trusted route before acting.'
    : choice === 'open'
      ? 'That is an easy choice to make under pressure. Pause on the urgent request, then verify the sender another way.'
      : null;

  return (
    <div className="site-shell">
      <header className="header">
        <nav className="wrap nav" aria-label="Main navigation">
          <a className="brand" href="#top" aria-label="Spot the Signal home" data-testid="link-home">
            <span className="brand-mark"><Eye size={18} strokeWidth={2.2} /></span>
            <span>Spot the Signal</span>
          </a>
          <div className="nav-links">
            <a href="#approach" data-testid="link-approach">The approach</a>
            <a href="#practice" data-testid="link-practice">Try a moment</a>
            <a href="#for-everyone" data-testid="link-audience">Who it’s for</a>
          </div>
          <a className="nav-cta" href="#get-started" data-testid="link-get-started">Explore the idea <ArrowRight size={15} /></a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <div className="eyebrow">A more human way to learn</div>
              <h1 className="display">Trust your eye.<br /><em>Train your pause.</em></h1>
              <p className="hero-lede">Spot the Signal is a proposed hands-on way to get better at spotting suspicious emails — by practicing the choices that show up in real life, then learning what to look for next time.</p>
              <div className="hero-actions">
                <a className="button-primary" href="#practice" data-testid="link-see-example">See a learning moment <ArrowRight size={16} /></a>
                <a className="button-outline" href="#approach" data-testid="link-how-it-works">How it could work</a>
              </div>
              <div className="hero-footnote"><span></span>Practice, not panic. Small lessons for everyday decisions.</div>
            </div>
            <div className="hero-art" aria-label="Illustration of an example email with a suspicious urgent request">
              <div className="orbit"></div>
              <div className="callout callout-one"><Zap size={14} /> Urgency is a clue</div>
              <div className="callout callout-two"><Fingerprint size={14} /> Check who it’s from</div>
              <article className="mail-card">
                <div className="mail-top"><i className="mail-dot"></i><i className="mail-dot"></i><i className="mail-dot"></i><span className="mail-label">EXAMPLE EMAIL</span></div>
                <div className="mail-content">
                  <div className="mail-from"><span className="sender-avatar">IT</span><span><strong>Workplace Support</strong><br />support@workplace-help.co</span></div>
                  <div className="mail-subject">Action needed: mailbox storage</div>
                  <div className="mail-body">Hi there,<br /><br />Your mailbox is almost full. <span className="highlight">Confirm your account within 2 hours</span> to avoid losing access to new messages.</div>
                  <span className="mail-link">Review mailbox</span>
                  <div className="mail-footer">This example is for learning purposes.</div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="signals section-pad" id="signals">
          <div className="wrap">
            <div className="section-head">
              <div><div className="eyebrow">Notice the details</div><h2 className="display">The clues are often<br />in the little things.</h2></div>
              <p>Suspicious messages can look polished and familiar. Learning to slow down and notice a few signals can make the next choice feel clearer.</p>
            </div>
            <div className="signal-list">
              <div className="signal-row"><span className="signal-num">01 /</span><h3>A sender that almost fits</h3><p>A tiny change in an address or display name can be easy to miss at a glance.</p><ArrowDownRight className="signal-arrow" size={20} /></div>
              <div className="signal-row"><span className="signal-num">02 /</span><h3>A rush to act</h3><p>Deadlines and warnings can push people to click before they have a moment to think.</p><ArrowDownRight className="signal-arrow" size={20} /></div>
              <div className="signal-row"><span className="signal-num">03 /</span><h3>A link with a different destination</h3><p>The words on a button do not always tell you where a link will actually take you.</p><ArrowDownRight className="signal-arrow" size={20} /></div>
            </div>
          </div>
        </section>

        <section className="section-pad" id="approach">
          <div className="wrap">
            <div className="section-head">
              <div><div className="eyebrow">Learn by doing</div><h2 className="display">A safer habit is built<br />one choice at a time.</h2></div>
              <p>Short, practical email scenarios turn abstract advice into a decision you can recognize when it matters.</p>
            </div>
            <div className="steps">
              <article className="step"><span className="step-number">01</span><h3>Meet a message</h3><p>Read an example email with the same everyday details that make real messages tricky.</p></article>
              <article className="step"><span className="step-number">02</span><h3>Make the call</h3><p>Choose what you would do next. No trick questions, no pressure to get it perfect.</p></article>
              <article className="step"><span className="step-number">03</span><h3>Take away a clue</h3><p>Get a clear explanation of what to notice and one sensible action to carry forward.</p></article>
            </div>
          </div>
        </section>

        <section className="practice" id="practice">
          <div className="wrap practice-grid">
            <div className="practice-copy">
              <div className="eyebrow">A glimpse of the learning moment</div>
              <h2 className="display">What would you do?</h2>
              <p>This sample scenario shows the kind of small, judgment-building choice the concept is designed around. Choose an answer to see the explanation.</p>
              <div className="micro-note"><CircleHelp size={16} /> There is no score here. The point is to make the reasoning easier to remember.</div>
            </div>
            <div className="quiz-card">
              <div className="quiz-head"><span>Sample scenario · 01</span><span>Practice moment</span></div>
              <div className="quiz-inner">
                <h3>A message from “Workplace Support”</h3>
                <div className="scenario">
                  <div className="scenario-from">From: support@workplace-help.co</div>
                  <div className="scenario-subject">Action needed: mailbox storage</div>
                  <p>Your mailbox is almost full. Confirm your account within 2 hours to avoid losing access to new messages.</p>
                </div>
                <div className="choice-label">What would you do next?</div>
                <div className="choices">
                  <button className={`choice ${choice === 'open' ? 'active' : ''}`} onClick={() => setChoice('open')} data-testid="button-open-link">Open the link to check</button>
                  <button className={`choice ${choice === 'verify' ? 'active' : ''}`} onClick={() => setChoice('verify')} data-testid="button-verify-sender">Verify the sender first</button>
                </div>
                {feedback && <div className="feedback" role="status" key={choice}><strong>{choice === 'verify' ? 'A thoughtful pause.' : 'A useful moment to pause.'}</strong>{feedback}</div>}
              </div>
            </div>
          </div>
        </section>

        <section className="audiences" id="for-everyone">
          <div className="wrap">
            <div className="section-head">
              <div><div className="eyebrow">Made for real life</div><h2 className="display">Useful at home.<br />Useful at work.</h2></div>
              <p>Clear examples for individuals, and a welcoming starting point for teams who want to make security conversations more practical.</p>
            </div>
            <div className="audience-grid">
              <article className="audience-card personal">
                <div className="audience-icon"><ShieldCheck size={20} /></div>
                <div><h3>For everyday inboxes</h3><p>Build confidence with familiar situations, plain-language explanations, and small habits that travel across devices and accounts.</p><a className="audience-link" href="#practice" data-testid="link-everyday-example">Try the sample moment <ArrowRight size={15} /></a></div>
              </article>
              <article className="audience-card teams">
                <div className="audience-icon"><Users size={20} /></div>
                <div><h3>For teams learning together</h3><p>Use a shared language for noticing suspicious requests and talking through what a safer next step looks like.</p><a className="audience-link" href="#get-started" data-testid="link-team-details">Explore the team concept <ArrowRight size={15} /></a></div>
              </article>
            </div>
          </div>
        </section>

        <section className="closing" id="get-started">
          <div className="wrap closing-row">
            <div><div className="eyebrow">An idea worth practicing</div><h2 className="display">A little more pause.<br />A lot more confidence.</h2></div>
            <a className="button-primary" href="#practice" data-testid="link-practice-again">Explore the sample <ArrowRight size={16} /></a>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-row">
          <a className="brand" href="#top" data-testid="link-footer-home"><span className="brand-mark"><Eye size={17} /></span><span>Spot the Signal</span></a>
          <span>A proposed learning experience for safer email habits.</span>
          <div className="footer-links"><a href="#approach" data-testid="link-footer-approach">Approach</a><a href="#practice" data-testid="link-footer-practice">Sample moment</a><a href="#for-everyone" data-testid="link-footer-audience">Who it’s for</a></div>
        </div>
      </footer>
    </div>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
