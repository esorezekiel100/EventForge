"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type AnalyticsData = {
  event: { id: string; title: string };
  metrics: {
    views: number;
    starts: number;
    completions: number;
    conversion: number;
    revenue: number;
  };
  registrationsOverTime: Array<{
    date: string;
    registrations: number;
    revenue: number;
  }>;
  fieldDropoff: Array<{ field: string; answered: number; dropoff: number }>;
};

export function AnalyticsDashboard({ data }: { data: AnalyticsData }) {
  const cards = [
    ["Views", data.metrics.views],
    ["Started", data.metrics.starts],
    ["Completed", data.metrics.completions],
    ["Conversion", `${data.metrics.conversion}%`],
    ["Revenue", `$${data.metrics.revenue.toFixed(2)}`],
  ];
  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-2xl border bg-[var(--surface)] p-4"
          >
            <p className="text-xs font-semibold text-[var(--muted)]">{label}</p>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </section>
      {data.metrics.views === 0 && (
        <p className="rounded-lg border px-3 py-2 text-xs text-[var(--muted)]">
          No public form views have been recorded for this event yet.
        </p>
      )}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="mb-5 font-semibold">Registrations over time</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.registrationsOverTime}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="registrations"
                  stroke="#6d4aff"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="mb-5 font-semibold">Field drop-off</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.fieldDropoff} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" unit="%" />
                <YAxis
                  type="category"
                  dataKey="field"
                  width={100}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Bar dataKey="dropoff" fill="#ef6a62" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
