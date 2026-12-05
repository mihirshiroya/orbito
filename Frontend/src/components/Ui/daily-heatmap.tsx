
import { useMemo, useState } from "react";
import {
  type HourlyHeatCell,
  formatMinutes,
  localDayKey,
} from "./analytics-data";

import { HeatmapLegend, heatmapBackground } from './heatmap-legend';

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const shortDate = (date: Date) =>
  date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

const hourLabel = (hour: number) =>
  `${String(hour).padStart(2, "0")}:00`;

export function DailyHeatmap({
  cells,
  generatedAt,
}: {
  cells?: HourlyHeatCell[];
  generatedAt: number;
}) {
  const [active, setActive] = useState<string | null>(null);

  const { rows, max, totalMinutes, activeHours } = useMemo(() => {
    const now = new Date(generatedAt);

    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );

    monday.setDate(
      monday.getDate() - ((monday.getDay() + 6) % 7),
    );

    const minutesByHour = new Map(
      (cells ?? []).map((cell) => [
        `${cell.date}/${cell.hour}`,
        cell.minutes,
      ]),
    );

    const rows = DAYS.map((weekday, index) => {
      const date = new Date(monday);

      date.setDate(date.getDate() + index);

      const dateKey = localDayKey(date);

      return {
        label: weekday.slice(0, 3),
        weekday,
        date,
        today: dateKey === localDayKey(now),

        hours: HOURS.map((hour) => {
          const key = `${dateKey}/${hour}`;

          const start = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
            hour,
          );

          return {
            key,
            hour,
            future: start.getTime() > now.getTime(),
            minutes: Math.max(
              0,
              minutesByHour.get(key) ?? 0,
            ),
          };
        }),
      };
    });

    const pastHours = rows
      .flatMap((row) => row.hours)
      .filter((slot) => !slot.future);

    return {
      rows,
      max: Math.max(
        1,
        ...pastHours.map((slot) => slot.minutes),
      ),
      totalMinutes: pastHours.reduce(
        (sum, slot) => sum + slot.minutes,
        0,
      ),
      activeHours: pastHours.filter(
        (slot) => slot.minutes > 0,
      ).length,
    };
  }, [cells, generatedAt]);

  const activeRow = rows.find((row) =>
    row.hours.some((slot) => slot.key === active),
  );

  const activeSlot = activeRow?.hours.find(
    (slot) => slot.key === active,
  );

  return (
    <section
      className="workspace-panel focus-heatmap focus-heatmap--daily flex h-full min-h-0 w-full flex-col"
      aria-labelledby="daily-heatmap-title"
    >
      <header className="heatmap-header">
        <div>
          <h3
            id="daily-heatmap-title"
            className="app-section-title"
          >
            Daily heatmap
          </h3>

          <p
            className="app-section-subtitle"
            aria-live="polite"
          >
            {cells === undefined
              ? "Hourly focus data is not available yet."
              : activeSlot && activeRow
                ? `${activeRow.label} · ${hourLabel(activeSlot.hour)}–${hourLabel(activeSlot.hour + 1)} · ${formatMinutes(activeSlot.minutes)}`
                : `${activeHours} active ${activeHours === 1 ? "hour" : "hours"} · ${formatMinutes(totalMinutes)} this week`}
          </p>
        </div>
        {cells !== undefined && <HeatmapLegend />}
      </header>

      {cells === undefined ? (
        <p className="my-auto text-center text-body-sm text-steel">
          Refresh after the analytics service is updated to see focus time by
          hour.
        </p>
      ) : (
        <div
          className="heatmap-scroll"
          role="region"
          aria-label="Scrollable hourly focus heatmap"
          tabIndex={0}
        >
          <table
            className="heatmap-tiles heatmap-table"
            onMouseLeave={() => setActive(null)}
          >
            <caption className="sr-only">
              Focus minutes by local hour for each day of the current week.
              Outlined tiles indicate future hours.
            </caption>

            <colgroup>
              <col className="heatmap-day-column" />

              {HOURS.map((hour) => (
                <col key={hour} />
              ))}
            </colgroup>

            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Day / hour</span>
                </th>

                {HOURS.map((hour) => (
                  <th
                    key={hour}
                    scope="col"
                    data-highlighted={activeSlot?.hour === hour || undefined}
                  >
                    <span className="sr-only">{hourLabel(hour)}</span>
                    <span className="heatmap-hour-label" aria-hidden="true">
                      <span>{hour % 12 || 12}</span>
                      <span>{hour < 12 ? "AM" : "PM"}</span>
                    </span>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr key={localDayKey(row.date)}>
                  <th
                    scope="row"
                    data-highlighted={row.today || activeRow === row || undefined}
                  >
                    {row.weekday}
                  </th>

                  {row.hours.map((slot) => (
                    <td key={slot.key}>
                      {slot.future ? (
                        <span
                          className="heatmap-dot heatmap-dot--future"
                          title={`${row.label}, ${shortDate(row.date)}, ${hourLabel(slot.hour)}: future hour`}
                          aria-label={`${row.label}, ${shortDate(row.date)}, ${hourLabel(slot.hour)}: future hour`}
                        />
                      ) : (
                        <button
                          type="button"
                          aria-label={`${row.label}, ${shortDate(row.date)}, ${hourLabel(slot.hour)}–${hourLabel(slot.hour + 1)}: ${formatMinutes(slot.minutes)}`}
                          title={`${hourLabel(slot.hour)}–${hourLabel(slot.hour + 1)} · ${formatMinutes(slot.minutes)}`}
                          className="heatmap-dot"
                          data-active={active === slot.key || undefined}
                          style={{
                            background: heatmapBackground(
                              slot.minutes,
                              max,
                            ),
                          }}
                          onMouseEnter={() => setActive(slot.key)}
                          onFocus={() => setActive(slot.key)}
                          onBlur={() => setActive(null)}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
