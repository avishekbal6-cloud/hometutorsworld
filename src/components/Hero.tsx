"use client";

import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { BookStack, GradCap, MatchScene, Pencil } from "@/components/illustrations";
import { site } from "@/lib/site";

const headline = "The right home tutor for your child,";
const highlight = "matched by people who check.";

// A floating 3D object that drifts against the mouse; `depth` is its max offset in px.
function Floating({
  mx,
  my,
  depth,
  className,
  children,
}: {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  depth: number;
  className: string;
  children: React.ReactNode;
}) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return (
    <motion.div aria-hidden="true" style={{ x, y }} className={`pointer-events-none absolute z-0 hidden lg:block ${className}`}>
      {children}
    </motion.div>
  );
}

export function Hero() {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 60, damping: 18 });
  const my = useSpring(rawY, { stiffness: 60, damping: 18 });

  function onMove(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    rawX.set((e.clientX - r.left) / r.width - 0.5);
    rawY.set((e.clientY - r.top) / r.height - 0.5);
  }

  function onLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  const words = headline.split(" ");

  return (
    <section onMouseMove={onMove} onMouseLeave={onLeave} className="relative overflow-hidden bg-night text-white">
      <Floating mx={mx} my={my} depth={-36} className="right-[3%] top-7 w-32"><GradCap /></Floating>
      <Floating mx={mx} my={my} depth={-24} className="bottom-9 right-[3%] w-[132px]"><BookStack /></Floating>
      <Floating mx={mx} my={my} depth={30} className="bottom-8 left-[2%] w-[150px]"><Pencil /></Floating>

      <div className="relative z-10 mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-6 py-16 md:py-24">
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-7">
          <span className="self-start rounded-full border border-[#5A3F7E] px-3.5 py-2 text-sm text-on-night">
            Home tutors across Delhi NCR
          </span>
          <h1 className="text-[40px] font-extrabold leading-[1.05] md:text-[64px]">
            {words.map((w, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.5, ease: "easeOut" }}
              >
                {w}&nbsp;
              </motion.span>
            ))}
            <motion.span
              className="text-accent"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: words.length * 0.06 + 0.1, duration: 0.6 }}
            >
              {highlight}
            </motion.span>
          </h1>
          <p className="max-w-[540px] text-[19px] leading-relaxed text-on-night">
            Verified tutors for every subject and class, from school boards to IIT-JEE and NEET. A free demo class
            within 24 hours, and a free replacement if it isn&apos;t the right fit.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <a href="#request" className="rounded-full bg-accent px-7 py-4 text-[17px] font-bold text-night transition hover:scale-[1.03]">
              Find a Tutor
            </a>
            <a href="#tutors" className="rounded-full border-[1.5px] border-[#8F72B5] px-7 py-4 text-[17px] font-semibold text-white transition hover:scale-[1.03] hover:bg-white/5">
              Become a Tutor
            </a>
          </div>
          <p className="text-[15px] text-[#B9A6D6]">
            Call or WhatsApp{" "}
            <a href={`tel:${site.phone}`} className="font-semibold text-white underline-offset-4 hover:underline">
              {site.phoneDisplay}
            </a>
          </p>
        </div>

        <div className="relative flex min-w-0 flex-[1_1_380px] flex-col">
          <MatchScene />
          <div className="htw-float relative ml-0 mt-2 flex max-w-[340px] flex-col gap-4 rounded-[20px] bg-white p-6 text-ink shadow-[0_24px_60px_rgba(10,4,20,0.35)] sm:ml-10">
            <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-primary">Tutor matched</span>
            <div className="flex items-center gap-3.5">
              <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-lavender font-bold text-primary" aria-hidden="true">AK</div>
              <div>
                <p className="text-[17px] font-semibold">Maths and Physics</p>
                <p className="text-sm text-muted">Class 11, CBSE · Dwarka, Delhi</p>
              </div>
            </div>
            <div className="flex justify-between border-t border-line pt-3.5 text-sm">
              <span className="text-muted">Documents</span>
              <span className="font-semibold text-success">Verified</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Demo class</span>
              <span className="font-semibold">Tomorrow, 5:00 pm</span>
            </div>
          </div>
          <div className="relative ml-0 mt-5 max-w-[220px] rounded-2xl bg-accent px-5 py-4 text-[15px] font-semibold text-night sm:ml-40">
            Free demo. Free replacement within a week.
          </div>
        </div>
      </div>
    </section>
  );
}
