const ITEMS = [
  { text: "Build skills", accent: "bg-[#b9572d]" },
  { text: "Practice with purpose", accent: "bg-[#737843]" },
  { text: "Track real progress", accent: "bg-[#8298aa]" },
  { text: "Find better opportunities", accent: "bg-[#b9572d]" },
];

function MarqueeHalf() {
  return (
    <div className="flex shrink-0 items-center">
      {[0, 1].map((dup) => (
        <div
          key={dup}
          className={`flex shrink-0 items-center gap-6 pr-6 ${
            dup === 1 ? "motion-reduce:hidden" : ""
          }`}
        >
          {ITEMS.map((item) => (
            <span
              key={`${dup}-${item.text}`}
              className="inline-flex items-center gap-6"
            >
              <span className="text-xs font-medium tracking-wide text-[#2c241f] sm:text-sm">
                {item.text}
              </span>
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${item.accent}`}
              />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function MarqueeSection() {
  return (
    <section
      aria-label="SkillGate Highlights"
      className="skillgate-marquee-container w-full max-w-full overflow-hidden border-y border-[#ded3c2] bg-[#fbf8f2] py-3.5"
    >
      <div className="skillgate-marquee-track motion-reduce:mx-auto motion-reduce:w-full motion-reduce:justify-center motion-reduce:px-4">
        <MarqueeHalf />
        <div aria-hidden="true" className="shrink-0 motion-reduce:hidden">
          <MarqueeHalf />
        </div>
      </div>
    </section>
  );
}
