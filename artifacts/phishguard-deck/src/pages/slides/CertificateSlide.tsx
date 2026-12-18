export default function CertificateSlide() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-accent text-on-accent font-body flex flex-col justify-between px-[6vw] py-[7vh]">
      <div className="flex items-end justify-between border-b-2 border-on-accent pb-[3vh]">
        <h1 className="font-display text-[4.5vw] font-bold leading-[1.04] tracking-tight text-on-accent text-balance">
          Shareable Certificate of Completion
        </h1>
        <span className="font-mono text-[1.5vw] font-semibold uppercase tracking-[0.12em] text-on-accent">
          VERIFIED CREDENTIAL
        </span>
      </div>

      <div className="grid grid-cols-12 gap-[4vw] items-center flex-1">
        <div className="col-span-4 flex flex-col justify-center">
          <span className="font-display text-[11vw] font-bold leading-[0.9] tracking-tighter text-on-accent">
            60%
          </span>
          <span className="font-mono text-[1.6vw] font-semibold uppercase tracking-[0.1em] text-on-accent mt-[2.4vh]">
            PASSING THRESHOLD
          </span>
        </div>

        <div className="col-span-8 flex flex-col gap-[4.2vh] border-l-2 border-on-accent pl-[4vw]">
          <p className="font-body text-[2.25vw] font-semibold leading-[1.38] text-on-accent text-pretty">
            Unlocked by scoring at least 60% on the inbox simulation test
          </p>

          <p className="font-body text-[2.25vw] font-semibold leading-[1.38] text-on-accent text-pretty">
            Personalized issuance with typo-correction protection (1 allowed
            edit) and unique certificate ID
          </p>

          <p className="font-body text-[2.25vw] font-semibold leading-[1.38] text-on-accent text-pretty">
            Instant 1:1 high-DPI PNG download, clean single-page PDF print, and
            one-click Add to LinkedIn
          </p>
        </div>
      </div>
    </div>
  );
}
