import {
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CATEGORY_LABELS } from '../../lib/format.js';

const tick = { fill: 'var(--muted)', fontSize: 12 };

export function CategoryRadar({ scores }) {
  const data = Object.entries(scores).map(([key, value]) => ({
    category: CATEGORY_LABELS[key] || key,
    score: value,
  }));
  return (
    <div className="h-72 w-full" role="img" aria-label="Radar chart of the score in each area">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke="var(--line)" />
          <PolarAngleAxis dataKey="category" tick={tick} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="score" stroke="var(--fg)" fill="var(--fg)" fillOpacity={0.12} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function IssuesByCategory({ issues }) {
  const counts = {};
  for (const i of issues) counts[i.category] = (counts[i.category] || 0) + 1;
  const data = Object.entries(counts)
    .map(([key, count]) => ({ category: CATEGORY_LABELS[key] || key, count }))
    .sort((a, b) => b.count - a.count);
  if (!data.length) return null;

  return (
    <div
      className="w-full"
      style={{ height: Math.max(180, data.length * 48 + 40) }}
      role="img"
      aria-label="Bar chart of issues found in each area"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16, top: 4, bottom: 4 }}>
          <XAxis type="number" allowDecimals={false} tick={tick} axisLine={{ stroke: 'var(--line)' }} tickLine={false} />
          <YAxis type="category" dataKey="category" width={100} tick={tick} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'var(--surface)' }}
            contentStyle={{
              background: 'var(--bg)',
              border: '1px solid var(--line)',
              borderRadius: 2,
              fontSize: 12,
            }}
            labelStyle={{ color: 'var(--fg)' }}
            itemStyle={{ color: 'var(--fg)' }}
          />
          <Bar dataKey="count" name="Issues" fill="var(--fg)" barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}