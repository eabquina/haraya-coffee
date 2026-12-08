"use client";

import { ErrorState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState title="This page didn't load" body="The data couldn't be read just now. Try again; if it keeps happening, check /api/health." action={<Button onClick={reset}>Try again</Button>} />;
}
