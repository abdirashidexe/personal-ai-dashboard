import { Amoeba, Atom, Boomerang, Starburst } from "./shapes";

/** Flat UPA-style scenery that sits behind the page content. */
export function Backdrop() {
  return (
    <div aria-hidden="true" className="decor pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Amoeba className="absolute -right-40 top-28 w-[460px] rotate-12 text-rust opacity-[0.14] dark:opacity-[0.12]" />
      <Boomerang className="absolute -left-28 bottom-6 w-[420px] -rotate-12 text-olive opacity-[0.2] dark:opacity-[0.18]" />
      <div className="halftone absolute -bottom-10 right-[8%] size-56 rounded-full text-tan opacity-25 dark:opacity-20" />
      <div className="absolute left-[7%] top-[38%] hidden size-24 rounded-full border-[3px] border-teal opacity-30 xl:block" />
      <Atom className="absolute left-[5%] top-40 hidden w-28 text-teal opacity-40 lg:block dark:opacity-50" />

      <Starburst size={34} rays={8} className="animate-twinkle absolute right-[12%] top-36 hidden text-mustard lg:block" />
      <Starburst size={18} className="absolute right-[18%] top-[52%] hidden text-rust opacity-80 lg:block" />
      <Starburst size={22} className="animate-twinkle absolute left-[12%] top-[62%] hidden text-mustard [animation-delay:1.1s] lg:block" />
      <Starburst size={14} className="absolute left-[18%] top-[24%] hidden text-tan lg:block" />
      <Starburst size={26} rays={8} className="animate-twinkle absolute bottom-[18%] right-[22%] hidden text-teal opacity-70 [animation-delay:2s] lg:block" />
    </div>
  );
}
