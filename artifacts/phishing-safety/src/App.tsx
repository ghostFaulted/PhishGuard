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
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { Badge, Button, Card, Modal, ProgressBar } from '@/components/phishguard-ui';

const queryClient = new QueryClient();

function Home() {
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('phishguard-theme');
    const shouldUseDark = savedTheme === 'dark';
    setDarkMode(shouldUseDark);
    document.documentElement.classList.toggle('dark', shouldUseDark);
  }, []);

  const toggleTheme = () => {
    const nextTheme = !darkMode;
    setDarkMode(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme);
    window.localStorage.setItem('phishguard-theme', nextTheme ? 'dark' : 'light');
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="page-shell" id="top">
      <header className="topbar">
        <nav className="container nav-wrap" aria-label="Nawigacja główna">
          <a className="brand" href="#top" aria-label="PhishGuard — strona główna" data-testid="link-home" onClick={closeMenu}>
            <span className="brand-mark" aria-hidden="true"><Eye size={21} strokeWidth={2.2} /></span>
            <span>PhishGuard</span>
          </a>
          <div id="primary-navigation" className={`nav-links${menuOpen ? ' is-open' : ''}`}>
            <a className="nav-link" href="#training" data-testid="link-training" onClick={closeMenu}>Szkolenie</a>
            <a className="nav-link" href="#simulation" data-testid="link-simulation" onClick={closeMenu}>Symulacja</a>
            <a className="nav-link" href="#check-email" data-testid="link-check-email" onClick={closeMenu}>Sprawdź maila</a>
            <Link className="nav-link" href="/detector" data-testid="link-detector" onClick={closeMenu}>Test detektora</Link>
          </div>
          <div className="nav-actions">
            <button
              className="icon-button"
              type="button"
              aria-label={darkMode ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
              title={darkMode ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
              onClick={toggleTheme}
              data-testid="button-toggle-theme"
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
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
                <Button variant="secondary" href="#journey" data-testid="link-see-steps">Zobacz etapy <ArrowDown size={17} /></Button>
              </div>
              <div className="hero-reassurance"><ShieldCheck size={18} /> Przyjazne dla osób, rodzin i zespołów.</div>
            </div>
            <div className="hero-visual" aria-label="Ilustracja przykładowej skrzynki pocztowej" role="img">
              <div className="visual-halo" />
              <div className="visual-card" aria-hidden="true">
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
              <p>Przygotowujemy przejrzyste miejsce na przyszły moduł szkoleniowy. Ta część jest jeszcze w budowie.</p>
            </div>
            <div className="module-layout">
              <Card className="primary-module">
                <div className="module-meta"><Clock3 size={16} /> Moduł w przygotowaniu</div>
                <div className="eyebrow"><span className="eyebrow-dot" />Miejsce na moduł</div>
                <h3>Tu pojawi się szkolenie</h3>
                <p>Przyszłe materiały będą wyjaśniać ważne tematy prostymi słowami i w spokojnym tempie.</p>
                <span className="coming-soon"><CircleHelp size={15} /> Treści zostaną dodane później</span>
              </Card>
              <Card>
                <div className="module-meta"><ShieldCheck size={16} /> Bez pośpiechu</div>
                <div className="eyebrow"><span className="eyebrow-dot" />Dla każdego</div>
                <h3>Jedna czytelna przestrzeń</h3>
                <p>Projektujemy ją z myślą o firmach, osobach prywatnych, seniorach i młodzieży.</p>
                <span className="coming-soon"><Check size={15} /> Jasny język i wygodna obsługa</span>
              </Card>
            </div>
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
                <div className="eyebrow"><span className="eyebrow-dot" />Własna sekcja</div>
                <h2 id="check-email-title">Sprawdź maila.</h2>
              </div>
              <p>Przygotowujemy czytelny punkt startu dla tej funkcji. Na tym etapie nie analizujemy wiadomości.</p>
            </div>
            <Card>
              <div className="module-meta"><Clock3 size={16} /> Funkcja w przygotowaniu</div>
              <div className="eyebrow"><span className="eyebrow-dot" />Miejsce na moduł</div>
              <h3>Tu pojawi się sekcja „Sprawdź maila”</h3>
              <p>W przyszłości znajdzie się tu moduł do samodzielnego poznawania sygnałów w wiadomościach.</p>
              <span className="coming-soon"><CircleHelp size={15} /> Bez formularza i integracji poczty</span>
            </Card>

            <div className="showcase" aria-label="Podgląd wspólnych elementów interfejsu">
              <div className="showcase-note">
                <h3>Wspólne elementy PhishGuard</h3>
                <p>Te przykładowe elementy pokazują język wizualny interfejsu — nie oceniają żadnej wiadomości.</p>
              </div>
              <div className="component-shelf">
                <Button size="small" variant="primary" type="button" onClick={() => setModalOpen(true)} data-testid="button-open-info">O projekcie <ArrowRight size={16} /></Button>
                <Button size="small" variant="secondary" type="button" onClick={() => document.getElementById('training')?.scrollIntoView({ behavior: 'smooth' })} data-testid="button-back-to-training">Wróć do szkolenia</Button>
                <Badge variant="safe">Wariant bezpieczny</Badge>
                <Badge variant="suspicious">Wariant podejrzany</Badge>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-soft" id="certificate" aria-labelledby="certificate-title">
          <div className="container">
            <div className="section-header">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" />Etap trzeci</div>
                <h2 id="certificate-title">Certyfikat — w swoim czasie.</h2>
              </div>
              <p>Ostatni etap jest zaplanowany na później. Nie wystawiamy jeszcze certyfikatów.</p>
            </div>
            <Card>
              <div className="module-meta"><Clock3 size={16} /> Etap w przygotowaniu</div>
              <div className="eyebrow"><span className="eyebrow-dot" />Miejsce na moduł</div>
              <h3>Tu pojawi się etap certyfikatu</h3>
              <p>Gdy ta część powstanie, będzie spokojnym podsumowaniem całej ścieżki.</p>
              <span className="coming-soon"><CircleHelp size={15} /> Certyfikat nie jest jeszcze dostępny</span>
            </Card>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-row">
          <a className="brand" href="#top" data-testid="link-footer-home">
            <span className="brand-mark" aria-hidden="true"><Eye size={19} /></span><span>PhishGuard</span>
          </a>
          <span>Proste kroki do bezpieczniejszej poczty.</span>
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
