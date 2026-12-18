export default function InboxSimulationSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body flex flex-col justify-between px-[6vw] py-[7vh]">
      <div className="flex items-end justify-between border-b border-hairline pb-[3vh]">
        <h1 className="font-display text-[4.5vw] font-bold leading-[1.05] tracking-tight text-text text-balance">
          Realistic Inbox Simulation Test
        </h1>
        <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.12em] text-accent">
          MODULE 02 — PROVE
        </span>
      </div>

      <div className="grid grid-cols-12 gap-[4vw] items-center flex-1">
        <div className="col-span-4 flex flex-col items-start justify-center border-r border-hairline pr-[3vw] h-[54vh]">
          <span className="font-display text-[13vw] font-bold leading-[0.88] tracking-tighter text-accent">
            10
          </span>
          <span className="font-mono text-[1.6vw] font-semibold uppercase tracking-[0.12em] text-text mt-[2.8vh]">
            SIMULATED MESSAGES
          </span>
          <span className="font-body text-[1.8vw] font-medium text-muted mt-[1vh]">
            Phishing • Spam • Legitimate
          </span>
        </div>

        <div className="col-span-8 flex flex-col gap-[4.5vh] pl-[1vw]">
          <div className="flex flex-col gap-[1vh] border-l-2 border-accent pl-[2.2vw]">
            <p className="font-body text-[2.2vw] font-medium leading-[1.4] text-text text-pretty">
              10-message simulated inbox mixing phishing, spam, and legitimate
              emails
            </p>
          </div>

          <div className="flex flex-col gap-[1vh] border-l-2 border-hairline pl-[2.2vw]">
            <p className="font-body text-[2.2vw] font-normal leading-[1.4] text-text text-pretty">
              Users inspect headers, links, and attachments before classifying
              each message
            </p>
          </div>

          <div className="flex flex-col gap-[1vh] border-l-2 border-hairline pl-[2.2vw]">
            <p className="font-body text-[2.2vw] font-normal leading-[1.4] text-text text-pretty">
              Post-test breakdown highlights missed clues and explains every
              decision
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
