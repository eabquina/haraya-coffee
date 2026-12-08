"use client";

import { ErrorState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <ErrorState title="That didn't brew right" body="Something went wrong loading this page. It's on our side, not yours." action={<Button onClick={reset}>Try again</Button>} />
    </div>
  );
}
