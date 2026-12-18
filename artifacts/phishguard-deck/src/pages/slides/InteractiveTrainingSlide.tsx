const base = import.meta.env.BASE_URL;

export default function InteractiveTrainingSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body">
      <div className="grid grid-cols-12 w-full h-full">
        <div className="col-span-7 flex flex-col justify-between pl-[6vw] pr-[4.5vw] py-[7vh]">
          <div className="flex flex-col gap-[1.8vh]">
            <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.12em] text-accent">
              MODULE 01 — TRAINING
            </span>
            <h1 className="font-display text-[4.5vw] font-bold leading-[1.05] tracking-tight text-text text-balance">
              Interactive Phishing Training
            </h1>
          </div>

          <div className="flex flex-col gap-[4.2vh]">
            <div className="flex items-start gap-[1.8vw]">
              <div className="w-[0.9vw] h-[0.9vw] bg-accent mt-[1.5vh] shrink-0" />
              <p className="font-body text-[2.15vw] font-normal leading-[1.42] text-text text-pretty">
                Guided, hands-on exercises modeled on real-world Polish and
                international scams
              </p>
            </div>

            <div className="flex items-start gap-[1.8vw]">
              <div className="w-[0.9vw] h-[0.9vw] bg-accent mt-[1.5vh] shrink-0" />
              <p className="font-body text-[2.15vw] font-normal leading-[1.42] text-text text-pretty">
                Teaches concrete inspection habits: checking sender domains,
                hovering links, and spotting pressure tactics
              </p>
            </div>

            <div className="flex items-start gap-[1.8vw]">
              <div className="w-[0.9vw] h-[0.9vw] bg-accent mt-[1.5vh] shrink-0" />
              <p className="font-body text-[2.15vw] font-normal leading-[1.42] text-text text-pretty">
                Immediate explanations reinforce why each message is safe or
                dangerous
              </p>
            </div>
          </div>

          <div className="border-t border-hairline pt-[2.2vh]">
            <span className="font-mono text-[1.5vw] text-muted uppercase tracking-[0.08em]">
              HABIT-DRIVEN INSPECTION
            </span>
          </div>
        </div>

        <div className="col-span-5 relative h-full overflow-hidden bg-surface border-l border-hairline">
          <img
            src={`${base}training-inspector.png`}
            crossOrigin="anonymous"
            alt="Email inspection beam visual"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 left-0 w-[5vw] bg-gradient-to-r from-bg to-transparent" />
        </div>
      </div>
    </div>
  );
}
