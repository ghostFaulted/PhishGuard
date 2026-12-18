export default function ArchitectureCloseSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body flex flex-col justify-between px-[6vw] py-[7vh]">
      <div className="flex items-center justify-between border-b border-hairline pb-[3.2vh]">
        <div className="flex items-center gap-[1.6vw]">
          <div className="w-[3.8vw] h-[3.8vw] rounded-full bg-accent flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="w-[2.2vw] h-[2.2vw]"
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
              <circle cx="16" cy="16" r="1.4" fill="#06110a" />
            </svg>
          </div>
          <h1 className="font-display text-[4.4vw] font-bold leading-[1.04] tracking-tight text-text text-balance">
            Built for Speed, Privacy, and Clarity
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-[4vw] flex-1 items-center">
        <div className="col-span-8 flex flex-col gap-[4vh]">
          <div className="border-l-4 border-accent pl-[2.2vw]">
            <p className="font-body text-[2.15vw] font-medium leading-[1.4] text-text text-pretty">
              Unified TypeScript monorepo: React + Vite web app, Express API,
              PostgreSQL + Drizzle, and shared mail-safety engine
            </p>
          </div>

          <div className="border-l-4 border-hairline pl-[2.2vw]">
            <p className="font-body text-[2.15vw] font-normal leading-[1.4] text-text text-pretty">
              Dual visual identity: Obsidian Sentinel dark mode (pitch black +
              neon green) and crisp light mode (white + neon purple)
            </p>
          </div>

          <div className="border-l-4 border-hairline pl-[2.2vw]">
            <p className="font-body text-[2.15vw] font-normal leading-[1.4] text-text text-pretty">
              100% free tool ready to train users and protect everyday inboxes
            </p>
          </div>
        </div>

        <div className="col-span-4 flex flex-col gap-[2.4vh]">
          <div className="bg-surface-elevated border border-hairline p-[2vw] flex items-center justify-between">
            <div className="flex flex-col gap-[0.6vh]">
              <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-accent">
                DARK MODE
              </span>
              <span className="font-display text-[2vw] font-bold text-text">
                Obsidian Sentinel
              </span>
            </div>
            <div className="w-[3.2vw] h-[3.2vw] rounded-full bg-accent shrink-0" />
          </div>

          <div className="bg-[#f8fafc] border border-hairline p-[2vw] flex items-center justify-between">
            <div className="flex flex-col gap-[0.6vh]">
              <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-light-accent">
                LIGHT MODE
              </span>
              <span className="font-display text-[2vw] font-bold text-[#0f172a]">
                Crisp Daylight
              </span>
            </div>
            <div className="w-[3.2vw] h-[3.2vw] rounded-full bg-light-accent shrink-0" />
          </div>
        </div>
      </div>

      <div className="bg-accent text-on-accent px-[2.8vw] py-[2vh] flex items-center justify-between">
        <span className="font-display text-[2.2vw] font-bold tracking-tight">
          PhishGuard — Before you click, verify.
        </span>
        <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.12em]">
          100% FREE
        </span>
      </div>
    </div>
  );
}
