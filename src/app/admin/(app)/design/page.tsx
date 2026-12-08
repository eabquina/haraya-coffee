import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { Logo, LogoMark } from "@/components/brand/logo";
import { ProductArt } from "@/components/brand/product-art";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from "@/components/ui/states";
import type { ArtSpec } from "@/db/schema";

export const metadata: Metadata = { title: "Design system" };

const SWATCHES = [
  ["roast", "bg-roast", "Text, dark surfaces"],
  ["crema", "bg-crema", "Muted surfaces"],
  ["paper", "bg-paper", "Page background"],
  ["terracotta", "bg-terracotta", "Decorative accent"],
  ["terracotta-deep", "bg-terracotta-deep", "Primary, links, focus"],
  ["sunrise", "bg-sunrise", "Logo sunrise, highlights"],
  ["sunrise-soft", "bg-sunrise-soft", "Brand badges"],
  ["leaf", "bg-leaf", "Success"],
  ["ube", "bg-ube", "Catering, signature"],
  ["bean", "bg-bean", "Secondary text"],
  ["line", "bg-line", "Borders"],
  ["danger", "bg-danger", "Errors"],
  ["warning", "bg-warning", "Warnings"],
  ["info", "bg-info", "Information"],
] as const;

const ARTS: [string, ArtSpec][] = [
  ["Ube Latte", { shape: "iced", base: "ube", accent: "crema", pattern: "swirl", garnish: "ice" }],
  ["Café Latte", { shape: "cup", base: "crema", accent: "roast", pattern: "none", garnish: "foam" }],
  ["Ensaymada", { shape: "pastry", base: "sunrise", accent: "crema", pattern: "dots", garnish: "none" }],
  ["Adobo Bowl", { shape: "bowl", base: "roast", accent: "sunrise", pattern: "none", garnish: "steam" }],
  ["Sunrise Blend", { shape: "bag", base: "terracotta", accent: "sunrise", pattern: "rays", garnish: "none" }],
  ["Sunrise Tee", { shape: "tee", base: "crema", accent: "terracotta", pattern: "rays", garnish: "none" }],
];

export default async function DesignPage() {
  await requireArea("design");
  return (
    <div className="grid gap-8">
      <PageHeader title="Design system" description="Tokens, logo and components as they ship. The written guide is DESIGN.md in the repository." />

      <Card>
        <CardHeader>
          <CardTitle>Logo</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid place-items-center gap-4 rounded-lg bg-paper p-8 ring-1 ring-border">
            <Logo />
            <LogoMark className="size-16" />
            <p className="text-xs text-bean">Light: on paper and crema</p>
          </div>
          <div className="grid place-items-center gap-4 rounded-lg bg-roast p-8">
            <Logo tone="dark" />
            <LogoMark tone="dark" className="size-16" />
            <p className="text-xs text-crema">Dark: on roast</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Colour tokens</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SWATCHES.map(([name, cls, use]) => (
            <div key={name} className="grid gap-1.5">
              <div className={`h-16 rounded-md ring-1 ring-border ${cls}`} />
              <p className="text-sm font-medium">{name}</p>
              <p className="text-xs text-bean">{use}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Type</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <p className="font-display text-5xl font-semibold">Brewed for what&apos;s next.</p>
          <p className="font-display text-3xl">Fraunces for headings and prices — ₱185.00</p>
          <p className="text-base">Instrument Sans for everything you read and tap. Order ahead, pick up in fifteen minutes.</p>
          <p className="text-sm text-bean">Secondary text uses bean (6.4:1 on paper).</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Buttons and badges</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Button>Place order</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="leaf">Mark ready</Button>
            <Button variant="danger">Void order</Button>
            <Button variant="link">Link</Button>
            <Button size="icon" aria-label="Add">
              <Plus />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge tone="brand">New</Badge>
            <Badge tone="success">In stock</Badge>
            <Badge tone="warning">Low</Badge>
            <Badge tone="danger">Negative</Badge>
            <Badge tone="info">Preparing</Badge>
            <Badge tone="ube">Catering</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Forms</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field label="Name" htmlFor="d-name" hint="As it should appear on the cup.">
            <Input id="d-name" placeholder="Andrea" />
          </Field>
          <Field label="Branch" htmlFor="d-branch">
            <Select id="d-branch" defaultValue="MKT">
              <option value="MKT">Legazpi Village</option>
              <option value="BGC">High Street</option>
            </Select>
          </Field>
          <Field label="Mobile number" htmlFor="d-phone" error="Enter an 11-digit mobile number.">
            <Input id="d-phone" aria-invalid defaultValue="0917" />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Product art</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-4 sm:grid-cols-6">
          {ARTS.map(([name, art]) => (
            <figure key={name} className="grid gap-2 text-center">
              <ProductArt art={art} label={name} className="aspect-square w-full rounded-lg bg-crema" />
              <figcaption className="text-xs text-bean">{name}</figcaption>
            </figure>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>States</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-3">
          <div className="grid content-start gap-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24" />
          </div>
          <EmptyState title="No orders in the queue" body="New online and counter orders appear here as soon as they're paid." />
          <ErrorState title="This page didn't load" body="Try again. If it keeps happening, check /api/health." />
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-4">
            <Stat label="Net sales today" value="₱48,210.00" hint="+8% vs last week" tone="up" />
            <Stat label="Orders" value="312" />
            <Stat label="Average ticket" value="₱154.52" />
            <Stat label="Low stock items" value="6" hint="2 negative" tone="down" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
