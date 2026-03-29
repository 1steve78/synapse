import { CheckIn } from '../stores/useHabitStore';

// Helper to construct a local Date at midnight from "YYYY-MM-DD"
export function getLocalMidnightDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayStr(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export function formatStreak(days: number): string {
  if (days === 1) return '1 Day';
  return `${days} Days`;
}

export function calculateGlobalStreak(checkIns: CheckIn[]): number {
  if (!checkIns || checkIns.length === 0) return 0;
  
  // Extract and sort unique dates descending
  const uniqueDates = Array.from(new Set(checkIns.map(c => c.date_str))).sort().reverse();
  if (uniqueDates.length === 0) return 0;

  const todayStr = getTodayStr();
  
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  // If the most recent check-in is not today and not yesterday, the streak is broken (0)
  if (uniqueDates[0] !== todayStr && uniqueDates[0] !== yesterdayStr) {
     return 0;
  }

  let currentStreak = 0;
  let currentDate = getLocalMidnightDate(uniqueDates[0]);
  
  for (let i = 0; i < uniqueDates.length; i++) {
    const dStr = uniqueDates[i];
    const expectedStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
    
    if (dStr === expectedStr) {
       currentStreak++;
       currentDate.setDate(currentDate.getDate() - 1);
    } else {
       break;
    }
  }

  return currentStreak;
}

export function calculateHabitStreak(habitId: string, checkIns: CheckIn[]): number {
  const habitCheckIns = checkIns.filter(c => c.habit_id === habitId);
  return calculateGlobalStreak(habitCheckIns);
}
