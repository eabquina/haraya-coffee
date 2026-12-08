import * as React from "react";
import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border bg-surface">
      <table className={cn("w-full text-sm", className)} {...props} />
    </div>
  );
}
export const THead = (p: React.ComponentProps<"thead">) => <thead className={cn("bg-crema/60 text-left text-xs uppercase tracking-wide text-bean", p.className)} {...p} />;
export const TBody = (p: React.ComponentProps<"tbody">) => <tbody className={cn("divide-y divide-border", p.className)} {...p} />;
export const TR = (p: React.ComponentProps<"tr">) => <tr className={cn("hover:bg-crema/40", p.className)} {...p} />;
export const TH = (p: React.ComponentProps<"th">) => <th className={cn("px-3 py-2.5 font-medium", p.className)} {...p} />;
export const TD = (p: React.ComponentProps<"td">) => <td className={cn("px-3 py-2.5 align-middle", p.className)} {...p} />;
