export default function DefenseLoopSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body">
      <div className="grid grid-cols-12 w-full h-full">
        <div className="col-span-4 bg-accent text-on-accent flex flex-col justify-between px-[4vw] py-[7vh]">
          <div className="flex items-center gap-[1vw]">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="w-[2.4vw] h-[2.4vw] shrink-0"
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
                r="4"
                stroke="#06110a"
                strokeWidth="2.4"
              />
            </svg>
            <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.12em]">
              4 CORE MODULES
            </span>
          </div>

          <h1 className="font-display text-[4.6vw] font-bold leading-[1.03] tracking-tight text-on-accent text-balance">
            One Complete Defense Loop
          </h1>

          <div className="border-t-2 border-on-accent pt-[2.4vh]">
            <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-on-accent">
              LEARN → PROVE → CHECK → PROTECT
            </span>
          </div>
        </div>

        <div className="col-span-8 grid grid-cols-2 grid-rows-2 px-[5vw] py-[7vh] gap-x-[4vw] gap-y-[5vh] bg-bg">
          <div className="flex flex-col justify-start border-t-2 border-accent pt-[2.6vh]">
            <h2 className="font-display text-[2.8vw] font-bold leading-none text-accent mb-[1.8vh]">
              Learn
            </h2>
            <p className="font-body text-[2vw] font-normal leading-[1.42] text-text text-pretty">
              interactive lessons on sender spoofing, fake links, attachments,
              and social engineering
            </p>
          </div>

          <div className="flex flex-col justify-start border-t-2 border-accent pt-[2.6vh]">
            <h2 className="font-display text-[2.8vw] font-bold leading-none text-accent mb-[1.8vh]">
              Prove
            </h2>
            <p className="font-body text-[2vw] font-normal leading-[1.42] text-text text-pretty">
              realistic 10-email inbox test with signal-by-signal review
            </p>
          </div>

          <div className="flex flex-col justify-start border-t-2 border-accent pt-[2.6vh]">
            <h2 className="font-display text-[2.8vw] font-bold leading-none text-accent mb-[1.8vh]">
              Check
            </h2>
            <p className="font-body text-[2vw] font-normal leading-[1.42] text-text text-pretty">
              paste any suspicious email or upload a screenshot for instant risk
              scoring
            </p>
          </div>

          <div className="flex flex-col justify-start border-t-2 border-accent pt-[2.6vh]">
            <h2 className="font-display text-[2.8vw] font-bold leading-none text-accent mb-[1.8vh]">
              Protect
            </h2>
            <p className="font-body text-[2vw] font-normal leading-[1.42] text-text text-pretty">
              lightweight browser extension guarding Gmail and Outlook in real
              time
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
