import { Button } from "@/components/ui/button";
import { Select, Label } from "@/components/ui/input";

/** GET form: switches the `?branch=` param. Extra params to keep are passed as hidden fields. */
export function BranchPicker({ branches, current, keep }: { branches: { code: string; name: string }[]; current: string; keep?: Record<string, string | undefined> }) {
  return (
    <form method="get" className="flex items-end gap-2">
      {Object.entries(keep ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div className="grid gap-1">
        <Label htmlFor="branch-pick" className="text-xs text-bean">
          Branch
        </Label>
        <Select id="branch-pick" name="branch" defaultValue={current} className="w-56">
          {branches.map((b) => (
            <option key={b.code} value={b.code}>
              {b.code} · {b.name}
            </option>
          ))}
        </Select>
      </div>
      <Button type="submit" variant="outline">
        Switch
      </Button>
    </form>
  );
}
