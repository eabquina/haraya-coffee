import { LogoMark, FICTION_NOTICE } from "@/components/brand/logo";

export function SettingUp({ state }: { state: "not-configured" | "setting-up" | "error" }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-5 bg-crema px-6 py-24 text-center">
      <LogoMark className="size-16" />
      <h1 className="text-3xl font-semibold sm:text-4xl">We&apos;re setting up — back in a moment</h1>
      <p className="max-w-md text-bean">
        {state === "error"
          ? "Our ordering system is taking a short break. Please try again in a few minutes."
          : "The kettle is on and the menu is being laid out. Refresh in a minute and we'll be ready to take your order."}
      </p>
      <p className="max-w-md text-xs text-bean">{FICTION_NOTICE}</p>
    </main>
  );
}
