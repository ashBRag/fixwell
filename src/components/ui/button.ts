/** Button looks shared by <button> and <a>. One radius, three weights of emphasis. */
const base =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] px-5 text-base font-bold transition-colors disabled:cursor-not-allowed aria-disabled:cursor-progress";

const variants = {
  primary: "bg-mat text-paper hover:bg-mat-deep aria-disabled:bg-mat-deep",
  secondary: "border-2 border-ink/80 bg-paper text-ink hover:bg-bench",
  danger: "bg-signal text-paper hover:bg-[#861c16] aria-disabled:bg-[#861c16]",
  dangerOutline: "border-2 border-signal bg-paper text-signal hover:bg-signal-wash",
  primaryOutline: "border-2 border-mat bg-paper text-mat hover:bg-mat-wash",
  quiet: "px-1 text-mat underline decoration-2 underline-offset-4 hover:text-mat-deep min-h-10",
} as const;

export function buttonClass(variant: keyof typeof variants, extra = ""): string {
  return `${base} ${variants[variant]} ${extra}`.trim();
}
