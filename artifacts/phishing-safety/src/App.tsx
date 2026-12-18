import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Detector from '@/pages/detector';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  Eye,
  MailCheck,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { MailAnalyzer } from './components/mail-analyzer';
import { MatrixLoader } from './components/matrix-loader';
import { CertificateSection } from './components/certificate-section';
import './components/certificate-section.css';
import { Button, Card, Modal, ProgressBar } from '@/components/phishguard-ui';

import { TrainingModule } from '@/components/TrainingModule';

const queryClient = new QueryClient();

function Home() {
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#check-email') {
      document.getElementById('check-email')?.scrollIntoView({ behavior: 'instant' });
    }
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="page-shell" id="top">
      <MatrixLoader />
      <header className="topbar">
        <nav className="container nav-wrap" aria-label="Nawigacja główna">
          <a className="brand" href="#top" aria-label="PhishGuard — strona główna" data-testid="link-home" onClick={closeMenu}>
            <span className="brand-mark" aria-hidden="true"><Eye size={20} strokeWidth={2.3} /></span>
            <span>PhishGuard<em className="brand-dot" aria-hidden="true">.</em></span>
          </a>
          <div id="primary-navigation" className={`nav-links${menuOpen ? ' is-open' : ''}`}>
            <a className="nav-link" href="#training" data-testid="link-training" onClick={closeMenu}>Szkolenie</a>
            <a className="nav-link" href="#simulation" data-testid="link-simulation" onClick={closeMenu}>Symulacja</a>
            <a className="nav-link" href="#check-email" data-testid="link-check-email" onClick={closeMenu}>Sprawdź maila</a>
            <Link className="nav-link" href="/detector" data-testid="link-detector" onClick={closeMenu}>Test detektora</Link>
          </div>
          <div className="nav-actions">
            <Button size="small" href="#training" className="nav-cta" onClick={closeMenu}>
              Zacznij <ArrowRight size={16} />
            </Button>
            <button
              className="icon-button menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Zamknij nawigację' : 'Otwórz nawigację'}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
              data-testid="button-toggle-menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-orbit" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" />Bezpieczniejsza poczta zaczyna się od wiedzy</div>
              <h1 id="hero-title">Zatrzymaj się.<br /><span>Sprawdź, zanim klikniesz.</span></h1>
              <p className="hero-lede">
                Phishing staje się coraz powszechniejszy, a fałszywe wiadomości coraz lepiej naśladują prawdziwe.
                PhishGuard pomoże Ci zatrzymać się i sprawdzić, co budzi wątpliwości — bez technicznego języka i straszenia.
              </p>
              <div className="hero-actions">
                <Button href="#training" data-testid="link-start-training">Zacznij szkolenie <ArrowRight size={18} /></Button>
                <Button variant="secondary" href="#check-email" data-testid="link-analyzer">Sprawdź maila <ArrowDown size={17} /></Button>
              </div>
              <div className="hero-reassurance"><ShieldCheck size={18} /> Przyjazne dla osób, rodzin i zespołów.</div>
            </div>
            <div className="hero-visual" aria-label="Ilustracja przykładowej skrzynki pocztowej" role="img">
              <div className="visual-halo" />
              <div className="visual-card" aria-hidden="true">
                <div className="visual-hud-bar">
                  <span className="visual-hud-status"><span className="eyebrow-dot" />SKRZYNKA // NADZÓR</span>
                  <span className="visual-hud-code">PG-01</span>
                </div>
                <div className="visual-card-head">
                  <span className="visual-icon"><MailCheck size={21} /></span>
                  <div><strong>Twoja skrzynka</strong><span>Wiadomość czeka na sprawdzenie</span></div>
                </div>
                <div className="visual-message">
                  <small>Wiadomość e-mail · przykład interfejsu</small>
                  <h3>Spokojnie. Masz chwilę, żeby sprawdzić.</h3>
                  <p>Najpierw przyjrzyj się wiadomości. Decyzja może poczekać.</p>
                </div>
                <div className="visual-placeholder"><span>W tym miejscu pojawią się elementy szkolenia</span><ChevronDown size={18} /></div>
              </div>
              <div className="visual-stamp"><Check size={18} /> Ucz się we własnym tempie</div>
            </div>
          </div>

          <div className="container">
            <div className="hero-metrics" aria-label="Najważniejsze zalety PhishGuard">
              <div className="hero-metric">
                <strong>01</strong>
                <span>Nauka bez presji czasu i ocen</span>
              </div>
              <div className="hero-metric">
                <strong>AI</strong>
                <span>Realne przykłady phishingu nowej generacji</span>
              </div>
              <div className="hero-metric">
                <strong>0 KB</strong>
                <span>Analiza treści bez zapisywania Twoich maili</span>
              </div>
              <div className="hero-metric">
                <strong>100%</strong>
                <span>Imienny certyfikat gotowy do pobrania</span>
              </div>
            </div>
          </div>
        </section>

        <section className="journey" id="journey" aria-label="Etapy programu">
          <div className="container">
            <div className="journey-inner">
              <div className="journey-heading">
                <strong>Twoja ścieżka w PhishGuard</strong>
                <span>Trzy proste etapy</span>
              </div>
              <div className="journey-steps" aria-label="Szkolenie, następnie symulacja, a na końcu certyfikat">
                <div className="journey-step is-current" aria-current="step"><span className="step-number">1</span><span>Szkolenie</span></div>
                <div className="journey-step"><span className="step-number">2</span><span>Symulacja</span></div>
                <div className="journey-step"><span className="step-number">3</span><span>Certyfikat</span></div>
              </div>
              <ProgressBar value={0} label="Postęp szkolenia — jeszcze nierozpoczęte" />
            </div>
          </div>
        </section>

        <section className="section" id="training" aria-labelledby="training-title">
          <div className="container">
            <div className="section-header">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" />Etap pierwszy</div>
                <h2 id="training-title">Szkolenie, które mówi po ludzku.</h2>
              </div>
              <p>Bez zegara i bez punktów. Krok po kroku przećwiczysz sprawdzanie wiadomości biznesowych w erze AI.</p>
            </div>
            <TrainingModule />
          </div>
        </section>

        <section className="section section-soft" id="simulation" aria-labelledby="simulation-title">
          <div className="container">
            <div className="section-header">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" />Etap drugi</div>
                <h2 id="simulation-title">Symulacja bez presji.</h2>
              </div>
              <p>Przyszły moduł pozwoli przećwiczyć wiedzę. Nie ma tu jeszcze ćwiczeń ani punktacji.</p>
            </div>
            <Card className="module-card">
              <div className="module-meta"><Clock3 size={16} /> Moduł w przygotowaniu</div>
              <div className="eyebrow"><span className="eyebrow-dot" />Miejsce na moduł</div>
              <h3>Tu pojawi się symulacja</h3>
              <p>Przestrzeń na przyszłe ćwiczenia w bezpiecznym, przyjaznym otoczeniu.</p>
              <span className="coming-soon"><CircleHelp size={15} /> Bez aktywnej symulacji</span>
            </Card>
          </div>
        </section>

        <section className="section" id="check-email" aria-labelledby="check-email-title">
          <div className="container">
            <div className="section-header">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" />Analizator wiadomości</div>
                <h2 id="check-email-title">Sprawdź maila.</h2>
              </div>
              <p>Wybierz przykład lub wklej wiadomość. Porównaj ocenę treści z tym, co zdradzają adresy i linki.</p>
            </div>
            <MailAnalyzer />
          </div>
        </section>

        <section className="section section-soft" id="certificate" aria-labelledby="certificate-title">
          <div className="container">
            <div className="section-header">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" />Etap trzeci</div>
                <h2 id="certificate-title">Certyfikat ukończenia kursu.</h2>
              </div>
              <p>Wpisz swoje imię i nazwisko, aby wygenerować imienny certyfikat potwierdzający ukończenie kursu PhishGuard.</p>
            </div>
            <CertificateSection />
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-row">
          <a className="brand" href="#top" data-testid="link-footer-home">
            <span className="brand-mark" aria-hidden="true"><Eye size={19} /></span><span>PhishGuard</span>
          </a>
          <Button size="small" variant="quiet" onClick={() => setModalOpen(true)}>O projekcie</Button>
          <div className="footer-links">
            <a href="#training" data-testid="link-footer-training">Szkolenie</a>
            <a href="#simulation" data-testid="link-footer-simulation">Symulacja</a>
            <a href="#check-email" data-testid="link-footer-check-email">Sprawdź maila</a>
          </div>
        </div>
      </footer>
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="O PhishGuard">
        <p>PhishGuard powstaje jako przyjazna przestrzeń do nauki bezpieczniejszych nawyków związanych z pocztą. Kolejne moduły są jeszcze w przygotowaniu.</p>
      </Modal>
    </div>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/detector" component={Detector} />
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
  useEffect(() => {
    document.documentElement.classList.add('dark');
    document.documentElement.classList.remove('light');
  }, []);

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
