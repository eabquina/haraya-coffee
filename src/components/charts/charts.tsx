"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPeso } from "@/lib/domain/money";

const axis = { fontSize: 11, fill: "var(--bean)" } as const;
const grid = "var(--line)";
const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--roast)",
} as const;

const compactPeso = (c: number) => (Math.abs(c) >= 100_000 ? `₱${Math.round(c / 100_000)}k` : `₱${Math.round(c / 100)}`);

function Frame({ label, height, children }: { label: string; height: number; children: React.ReactElement }) {
  return (
    <div role="img" aria-label={label} style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export function SalesAreaChart({ data }: { data: { day: string; net: number; orders: number }[] }) {
  const total = data.reduce((a, d) => a + d.net, 0);
  const rows = data.map((d) => ({ ...d, label: d.day.slice(5).replace("-", "/") }));
  return (
    <Frame label={`Net sales per day for the last ${data.length} days, ${formatPeso(total)} in total`} height={260}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--terracotta-deep)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--terracotta-deep)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} minTickGap={24} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={compactPeso} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [formatPeso(Number(v)), "Net sales"]} labelFormatter={(l) => `Day ${l}`} />
        <Area type="monotone" dataKey="net" stroke="var(--terracotta-deep)" strokeWidth={2} fill="url(#salesFill)" />
      </AreaChart>
    </Frame>
  );
}

export function BranchBarChart({ data }: { data: { code: string; name: string; net: number }[] }) {
  return (
    <Frame label={`Net sales by branch: ${data.map((d) => `${d.name} ${formatPeso(d.net)}`).join(", ")}`} height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="code" tick={axis} tickLine={false} axisLine={{ stroke: grid }} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={compactPeso} />
        <Tooltip cursor={{ fill: "var(--crema)" }} contentStyle={tooltipStyle} formatter={(v) => [formatPeso(Number(v)), "Net sales"]} labelFormatter={(l) => data.find((d) => d.code === l)?.name ?? String(l)} />
        <Bar dataKey="net" fill="var(--leaf)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </Frame>
  );
}

export function HourBarChart({ data }: { data: { hour: number; orders: number; net: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: `${d.hour % 12 === 0 ? 12 : d.hour % 12}${d.hour < 12 ? "a" : "p"}` }));
  return (
    <Frame label={`Net sales by hour today, ${data.reduce((a, d) => a + d.orders, 0)} orders`} height={220}>
      <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={{ stroke: grid }} interval={0} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={44} tickFormatter={compactPeso} />
        <Tooltip cursor={{ fill: "var(--crema)" }} contentStyle={tooltipStyle} formatter={(v, _n, item) => [`${formatPeso(Number(v))} (${(item.payload as { orders: number }).orders} orders)`, "Net sales"]} />
        <Bar dataKey="net" fill="var(--ube)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </Frame>
  );
}
