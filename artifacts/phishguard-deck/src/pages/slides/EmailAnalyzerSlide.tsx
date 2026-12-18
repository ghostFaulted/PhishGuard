export default function EmailAnalyzerSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body flex flex-col justify-between px-[6vw] py-[7vh]">
      <div className="flex items-end justify-between border-b border-hairline pb-[3vh]">
        <h1 className="font-display text-[4.2vw] font-bold leading-[1.06] tracking-tight text-text text-balance">
          Privacy-First Email &amp; Screenshot Analyzer
        </h1>
        <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.12em] text-accent">
          MODULE 03 — CHECK
        </span>
      </div>

      <div className="grid grid-cols-4 gap-[2vw] flex-1 items-stretch pt-[5vh] pb-[2vh]">
        <div className="bg-surface-elevated border border-hairline border-t-4 border-t-accent p-[2vw] flex flex-col justify-between">
          <div className="flex flex-col gap-[2vh]">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              className="w-[2.6vw] h-[2.6vw] text-accent"
              aria-hidden="true"
            >
              <path
                d="M14 3L24 7.5V14C24 19.6 19.7 23.8 14 25.5C8.3 23.8 4 19.6 4 14V7.5L14 3Z"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M10 14.2L12.8 17L18.2 11.4"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <h2 className="font-display text-[2.1vw] font-bold leading-tight text-text">
              Hybrid Engine
            </h2>
          </div>
          <p className="font-body text-[2vw] font-normal leading-[1.4] text-muted text-pretty">
            Combines fast local heuristic rules with optional AI risk analysis
          </p>
        </div>

        <div className="bg-surface-elevated border border-hairline border-t-4 border-t-accent p-[2vw] flex flex-col justify-between">
          <div className="flex flex-col gap-[2vh]">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              className="w-[2.6vw] h-[2.6vw] text-accent"
              aria-hidden="true"
            >
              <rect
                x="4"
                y="5"
                width="20"
                height="18"
                rx="2"
                stroke="#2dff72"
                strokeWidth="2"
              />
              <path
                d="M8 10H20M8 14.5H16M8 19H13"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <h2 className="font-display text-[2.1vw] font-bold leading-tight text-text">
              Screenshot OCR
            </h2>
          </div>
          <p className="font-body text-[2vw] font-normal leading-[1.4] text-muted text-pretty">
            Extracts text from email screenshots via OCR to catch image-only
            phishing
          </p>
        </div>

        <div className="bg-surface-elevated border border-hairline border-t-4 border-t-accent p-[2vw] flex flex-col justify-between">
          <div className="flex flex-col gap-[2vh]">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              className="w-[2.6vw] h-[2.6vw] text-accent"
              aria-hidden="true"
            >
              <circle
                cx="13"
                cy="13"
                r="7.5"
                stroke="#2dff72"
                strokeWidth="2"
              />
              <path
                d="M19 19L24 24"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M13 9.5V13.5M13 16.5H13.01"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <h2 className="font-display text-[2.1vw] font-bold leading-tight text-text">
              Inline Signals
            </h2>
          </div>
          <p className="font-body text-[2vw] font-normal leading-[1.4] text-muted text-pretty">
            Highlights risky signals directly inside the message preview
            alongside clear next steps
          </p>
        </div>

        <div className="bg-surface-elevated border border-hairline border-t-4 border-t-accent p-[2vw] flex flex-col justify-between">
          <div className="flex flex-col gap-[2vh]">
            <svg
              viewBox="0 0 28 28"
              fill="none"
              className="w-[2.6vw] h-[2.6vw] text-accent"
              aria-hidden="true"
            >
              <rect
                x="6"
                y="12"
                width="16"
                height="11"
                rx="2"
                stroke="#2dff72"
                strokeWidth="2"
              />
              <path
                d="M9.5 12V9C9.5 6.5 11.5 4.5 14 4.5C16.5 4.5 18.5 6.5 18.5 9V12"
                stroke="#2dff72"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <h2 className="font-display text-[2.1vw] font-bold leading-tight text-text">
              Zero Storage
            </h2>
          </div>
          <p className="font-body text-[2vw] font-normal leading-[1.4] text-muted text-pretty">
            Explicit privacy consent: personal data is never collected or stored
          </p>
        </div>
      </div>
    </div>
  );
}
