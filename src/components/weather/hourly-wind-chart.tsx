"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HourlyWeatherPoint, WeatherThresholds } from "@/lib/weather";

export interface HourlyWindChartProps {
  points: HourlyWeatherPoint[];
  thresholds: WeatherThresholds;
  height?: number;
}

export default function HourlyWindChart({
  points,
  thresholds,
  height = 148,
}: HourlyWindChartProps) {
  const data = points.slice(0, 12).map((p) => ({
    hour: p.hourLabel,
    wind: p.windKmh,
    precip: p.precipProbability,
    temp: p.tempC,
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <div
      className="w-full"
      style={{ height }}
      aria-label="Saatlik rüzgâr hızı tahmini grafiği"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            vertical={false}
          />
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
            unit=" "
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border)",
              borderRadius: "12px",
              fontSize: "12px",
              color: "var(--text)",
            }}
            formatter={(value, name) => {
              const num = typeof value === "number" ? value : Number(value ?? 0);
              if (name === "wind") return [`${num.toFixed(1)} km/s`, "Rüzgâr"];
              if (name === "precip") return [`%${Math.round(num)}`, "Yağış Olasılığı"];
              return [`${num.toFixed(1)} °C`, "Sıcaklık"];
            }}
          />
          <ReferenceLine
            y={thresholds.windSafeMax}
            stroke="var(--accent)"
            strokeDasharray="4 4"
          />
          <ReferenceLine
            y={thresholds.windCautionMax}
            stroke="var(--danger)"
            strokeDasharray="4 4"
          />
          <Area
            type="monotone"
            dataKey="wind"
            stroke="var(--info)"
            strokeWidth={2}
            fill="var(--info-soft)"
            fillOpacity={0.75}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
