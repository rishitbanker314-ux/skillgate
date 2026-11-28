import { RevealOnScroll } from "@/components/landing/MotionPrimitives";

export function TestimonialSection() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-8 sm:py-28">
      <RevealOnScroll>
        <blockquote className="font-serif text-2xl leading-relaxed font-normal text-[#2c241f] sm:text-4xl sm:leading-snug">
          “SkillGate gives students a clearer sense of what to improve, what to
          practice, and where to go next.”
        </blockquote>

        <div className="mt-8 space-y-1">
          <p className="text-sm font-semibold text-[#2c241f]">
            Student Success Team
          </p>
          <p className="text-xs text-[#756b60]">
            SkillGate Partner Institution
          </p>
        </div>
      </RevealOnScroll>
    </section>
  );
}
