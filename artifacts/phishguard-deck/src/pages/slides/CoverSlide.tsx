const base = import.meta.env.BASE_URL;

export default function CoverSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body">
      <div className="grid grid-cols-12 w-full h-full">
        <div className="col-span-7 flex flex-col justify-between pl-[6vw] pr-[4vw] py-[7vh] relative z-10">
          <div className="flex items-center gap-[1.4vw]">
            <div className="w-[4.2vw] h-[4.2vw] rounded-full bg-accent flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 32 32"
                fill="none"
                className="w-[2.4vw] h-[2.4vw]"
                aria-hidden="true"
              >
                <path
                  d="M3.5 16C6.8 10.2 11.1 7.5 16 7.5C20.9 7.5 25.2 10.2 28.5 16C25.2 21.8 20.9 24.5 16 24.5C11.1 24.5 6.8 21.8 3.5 16Z"
                  stroke="#06110a"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx="16"
                  cy="16"
                  r="4.2"
                  stroke="#06110a"
                  strokeWidth="2.4"
                />
                <circle cx="16" cy="16" r="1.5" fill="#06110a" />
              </svg>
            </div>
            <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.12em] text-accent">
              OBSIDIAN SENTINEL
            </span>
          </div>

          <div className="flex flex-col gap-[3.2vh]">
            <div className="w-[5vw] h-[0.5vh] bg-accent" />
            <h1 className="font-display text-[6.8vw] font-bold leading-[0.98] tracking-tight text-text text-balance">
              PhishGuard
            </h1>
            <p className="font-body text-[2.25vw] font-medium leading-[1.45] text-muted max-w-[46vw] text-pretty">
              Before you click — verify. Free, practical phishing defense
              through hands-on training, inbox simulation, email analysis, and
              browser protection.
            </p>
          </div>

          <div className="flex items-center gap-[2.4vw] border-t border-hairline pt-[2.8vh]">
            <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.1em] text-text">
              WEB APP
            </span>
            <span className="text-accent font-mono text-[1.5vw]">/</span>
            <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.1em] text-text">
              MANIFEST V3 EXTENSION
            </span>
          </div>
        </div>

        <div className="col-span-5 relative h-full overflow-hidden bg-surface border-l border-hairline">
          <img
            src={`${base}sentinel-hero.png`}
            crossOrigin="anonymous"
            alt="PhishGuard sentinel visual"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 left-0 w-[6vw] bg-gradient-to-r from-bg to-transparent" />
        </div>
      </div>
    </div>
  );
}
