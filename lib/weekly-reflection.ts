import { CheckIn, Habit } from '../stores/useHabitStore';
import { getLocalMidnightDate, getTodayStr } from './streak';

export interface DaySummary {
  dateStr: string;
  label: string;
  completed: number;
  total: number;
  rate: number; // 0-1
}

export interface WeeklyReport {
  days: DaySummary[];
  bestDay: DaySummary | null;
  worstDay: DaySummary | null;
  weeklyCompletionRate: number; // 0-100
  totalCompletionsThisWeek: number;
  mostConsistentHabit: string | null;
  mostMissedHabit: string | null;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Generates a date string N days ago from today */
function daysAgoStr(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function buildWeeklyReport(habits: Habit[], checkIns: CheckIn[]): WeeklyReport {
  const totalHabits = habits.length;

  // Build last 7 days (today = day 0, 6 days ago = day 6)
  const days: DaySummary[] = [];
  for (let i = 6; i >= 0; i--) {
    const dateStr = daysAgoStr(i);
    const dayOfWeek = getLocalMidnightDate(dateStr).getDay();
    const completedForDay = checkIns.filter(
      c => c.date_str === dateStr && habits.some(h => h.id === c.habit_id)
    ).length;
    const rate = totalHabits > 0 ? completedForDay / totalHabits : 0;
    days.push({
      dateStr,
      label: DAY_LABELS[dayOfWeek],
      completed: completedForDay,
      total: totalHabits,
      rate,
    });
  }

  const daysWithData = days.filter(d => d.total > 0);
  const bestDay = daysWithData.length > 0
    ? daysWithData.reduce((a, b) => (b.rate > a.rate ? b : a))
    : null;
  const worstDay = daysWithData.length > 0
    ? daysWithData.reduce((a, b) => (b.rate < a.rate ? b : a))
    : null;

  const totalCompletionsThisWeek = days.reduce((sum, d) => sum + d.completed, 0);
  const possibleThisWeek = totalHabits * 7;
  const weeklyCompletionRate = possibleThisWeek > 0
    ? Math.round((totalCompletionsThisWeek / possibleThisWeek) * 100)
    : 0;

  // Per-habit stats this week
  const last7Days = days.map(d => d.dateStr);
  let mostConsistentHabit: string | null = null;
  let mostMissedHabit: string | null = null;

  if (habits.length > 0) {
    const habitCompletions = habits.map(h => ({
      title: h.title,
      count: checkIns.filter(c => c.habit_id === h.id && last7Days.includes(c.date_str)).length,
    }));

    const sorted = [...habitCompletions].sort((a, b) => b.count - a.count);
    mostConsistentHabit = sorted[0]?.title ?? null;
    mostMissedHabit = sorted[sorted.length - 1]?.title ?? null;
    if (mostConsistentHabit === mostMissedHabit) mostMissedHabit = null;
  }

  return {
    days,
    bestDay,
    worstDay,
    weeklyCompletionRate,
    totalCompletionsThisWeek,
    mostConsistentHabit,
    mostMissedHabit,
  };
}

export function generateWeeklyReflectionContext(report: WeeklyReport, habits: Habit[]): string {
  let ctx = `--- WEEKLY REFLECTION CONTEXT (Last 7 Days) ---\n`;
  ctx += `Overall Weekly Completion Rate: ${report.weeklyCompletionRate}%\n`;
  ctx += `Total Check-ins This Week: ${report.totalCompletionsThisWeek}\n`;

  if (report.bestDay) {
    ctx += `Best Day: ${report.bestDay.label} (${report.bestDay.dateStr}) — ${report.bestDay.completed}/${report.bestDay.total} habits\n`;
  }
  if (report.worstDay) {
    ctx += `Weakest Day: ${report.worstDay.label} (${report.worstDay.dateStr}) — ${report.worstDay.completed}/${report.worstDay.total} habits\n`;
  }
  if (report.mostConsistentHabit) {
    ctx += `Most Consistent Habit: "${report.mostConsistentHabit}"\n`;
  }
  if (report.mostMissedHabit) {
    ctx += `Most Missed Habit: "${report.mostMissedHabit}"\n`;
  }

  ctx += `\nDay-by-Day Breakdown:\n`;
  for (const day of report.days) {
    const bar = '█'.repeat(Math.round(day.rate * 5)) + '░'.repeat(5 - Math.round(day.rate * 5));
    ctx += `  ${day.label} (${day.dateStr}): [${bar}] ${day.completed}/${day.total}\n`;
  }

  ctx += `\nROLE PLAY INSTRUCTIONS:\n`;
  ctx += `You are "Syn" inside the Synapse habit tracker. Based ONLY on this weekly data, write a 2-4 sentence brutally honest weekly reflection. Acknowledge what went well, call out weaknesses directly, and give one concrete directive for next week. Do not be generic. Be driven and edgy in tone.\n`;

  return ctx;
}
