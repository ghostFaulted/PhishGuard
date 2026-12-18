export default function BrowserExtensionSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body">
      <div className="grid grid-cols-12 w-full h-full">
        <div className="col-span-7 flex flex-col justify-between pl-[6vw] pr-[4.5vw] py-[7vh]">
          <div className="flex flex-col gap-[1.8vh]">
            <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.12em] text-accent">
              MODULE 04 — PROTECT
            </span>
            <h1 className="font-display text-[4.5vw] font-bold leading-[1.05] tracking-tight text-text text-balance">
              Real-Time Browser Extension
            </h1>
          </div>

          <div className="flex flex-col gap-[4.2vh]">
            <div className="grid grid-cols-12 items-baseline border-b border-hairline pb-[3.2vh]">
              <span className="col-span-2 font-display text-[3vw] font-bold text-accent">
                01
              </span>
              <p className="col-span-10 font-body text-[2.1vw] font-normal leading-[1.4] text-text text-pretty">
                Lightweight Manifest V3 extension for Gmail and Outlook webmail
              </p>
            </div>

            <div className="grid grid-cols-12 items-baseline border-b border-hairline pb-[3.2vh]">
              <span className="col-span-2 font-display text-[3vw] font-bold text-accent">
                02
              </span>
              <p className="col-span-10 font-body text-[2.1vw] font-normal leading-[1.4] text-text text-pretty">
                Runs the shared PhishGuard detection engine locally in the
                browser
              </p>
            </div>

            <div className="grid grid-cols-12 items-baseline">
              <span className="col-span-2 font-display text-[3vw] font-bold text-accent">
                03
              </span>
              <p className="col-span-10 font-body text-[2.1vw] font-normal leading-[1.4] text-text text-pretty">
                Flags suspicious senders, missing sender addresses, image-only
                emails, and dangerous links on the spot
              </p>
            </div>
          </div>
        </div>

        <div className="col-span-5 bg-accent text-on-accent flex flex-col justify-between px-[4vw] py-[6vh]">
          <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.12em] text-on-accent">
            LOCAL EXECUTION FLOW
          </span>

          <div className="flex flex-col gap-[1.8vh]">
            <div className="border-2 border-on-accent px-[1.8vw] py-[2vh]">
              <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-on-accent block mb-[0.6vh]">
                WEBMAIL HOSTS
              </span>
              <p className="font-display text-[2.2vw] font-bold leading-tight text-on-accent">
                Gmail &amp; Outlook Webmail
              </p>
            </div>

            <div className="flex justify-center">
              <span className="font-mono text-[2vw] font-bold leading-none text-on-accent">
                ↓
              </span>
            </div>

            <div className="bg-on-accent text-accent px-[1.8vw] py-[2vh]">
              <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-text block mb-[0.6vh]">
                CHROME / EDGE MV3
              </span>
              <p className="font-display text-[2.2vw] font-bold leading-tight text-accent">
                Shared Local Engine
              </p>
            </div>

            <div className="flex justify-center">
              <span className="font-mono text-[2vw] font-bold leading-none text-on-accent">
                ↓
              </span>
            </div>

            <div className="border-2 border-on-accent px-[1.8vw] py-[2vh]">
              <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-on-accent block mb-[0.6vh]">
                LIVE SIGNALS
              </span>
              <p className="font-display text-[2.1vw] font-bold leading-tight text-on-accent">
                Instant Risk Banner &amp; Link Alerts
              </p>
            </div>
          </div>

          <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.08em] text-on-accent">
            ZERO CLOUD DEPENDENCY
          </span>
        </div>
      </div>
    </div>
  );
}
