import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center justify-items-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-4xl font-semibold">We couldn&apos;t find that page</h1>
      <p className="text-bean">The link may be old, or the order number may have a typo. The menu is always a safe place to start.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild><Link href="/menu">See the menu</Link></Button>
        <Button asChild variant="ghost"><Link href="/">Back home</Link></Button>
      </div>
    </main>
  );
}
