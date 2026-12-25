import { Info } from "lucide-react";

import { MANDATORY_DISCLAIMER } from "@/lib/engine";

export function DisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="Illustrative score disclaimer"
      className="border-b border-amber-200/80 bg-amber-50/90 px-4 py-2 text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2 text-xs font-medium leading-snug sm:text-[13px]">
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>{MANDATORY_DISCLAIMER}</span>
      </div>
    </div>
  );
}
