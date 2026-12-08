import { isDbConfigured } from "@/db";
import { getBranchByCode, getMenu } from "@/lib/server/menu";

/** Public menu for one café, with that branch's prices and availability. */
export async function GET(req: Request) {
  if (!isDbConfigured()) return Response.json({ error: "Not available yet." }, { status: 503 });
  const code = new URL(req.url).searchParams.get("branch") ?? "MKT";
  const branch = await getBranchByCode(code);
  if (!branch || branch.kind === "commissary") return Response.json({ error: "Unknown café." }, { status: 404 });
  const categories = await getMenu(branch.id);
  return Response.json({ branch: { code: branch.code, name: branch.name, city: branch.city, opensAt: branch.opensAt, closesAt: branch.closesAt }, categories });
}
