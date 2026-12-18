export default function WhyPhishingWorksSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg text-text font-body flex flex-col justify-between px-[6vw] py-[7vh]">
      <div className="flex items-end justify-between border-b border-hairline pb-[3.2vh]">
        <h1 className="font-display text-[4.8vw] font-bold leading-[1.04] tracking-tight text-text text-balance">
          Why Phishing Still Works
        </h1>
        <span className="font-mono text-[1.5vw] font-medium uppercase tracking-[0.12em] text-accent">
          THE PROBLEM
        </span>
      </div>

      <div className="flex flex-col flex-1 justify-center">
        <div className="grid grid-cols-12 items-baseline py-[4.6vh] border-b border-hairline">
          <div className="col-span-2">
            <span className="font-display text-[4.2vw] font-bold leading-none text-accent">
              01
            </span>
          </div>
          <div className="col-span-10">
            <p className="font-body text-[2.35vw] font-medium leading-[1.38] text-text text-pretty">
              Everyday inbox attacks hide behind familiar brands, urgent
              deadlines, and lookalike domains
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 items-baseline py-[4.6vh] border-b border-hairline">
          <div className="col-span-2">
            <span className="font-display text-[4.2vw] font-bold leading-none text-accent">
              02
            </span>
          </div>
          <div className="col-span-10">
            <p className="font-body text-[2.35vw] font-medium leading-[1.38] text-text text-pretty">
              Static security slides are forgotten the moment a realistic email
              lands
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 items-baseline py-[4.6vh]">
          <div className="col-span-2">
            <span className="font-display text-[4.2vw] font-bold leading-none text-accent">
              03
            </span>
          </div>
          <div className="col-span-10">
            <p className="font-body text-[2.35vw] font-medium leading-[1.38] text-text text-pretty">
              Users need safe practice, instant verification, and live
              protection where they actually read mail
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
