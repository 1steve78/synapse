import { useHabitStore } from '../stores/useHabitStore';
import { getTodayStr, calculateGlobalStreak, calculateHabitStreak } from './streak';

export function generatePromptContext() {
  const { habits, checkIns } = useHabitStore.getState();

  const todayStr = getTodayStr();
  const globalStreak = calculateGlobalStreak(checkIns);

  const totalHabits = habits.length;
  const todayCheckIns = checkIns.filter(c => c.date_str === todayStr);
  const completedToday = totalHabits > 0 ? todayCheckIns.filter(c => habits.some(h => h.id === c.habit_id)).length : 0;

  let context = `--- CURRENT USER CONTEXT ---\n`;
  context += `Today's Date: ${todayStr}\n`;
  context += `Total Active Habits: ${totalHabits}\n`;
  context += `Habits Done Today: ${completedToday} out of ${totalHabits}\n`;
  context += `Global Check-in Streak: ${globalStreak} days\n\n`;

  context += `Active Habits Status:\n`;
  if (habits.length === 0) {
    context += `User currently has no habits setup. Tell them to start by adding some simple habits.\n`;
  } else {
    for (const habit of habits) {
      const completions = checkIns.filter(c => c.habit_id === habit.id).length;
      const streak = calculateHabitStreak(habit.id, checkIns);
      const isDoneToday = todayCheckIns.some(c => c.habit_id === habit.id);
      context += `- [${isDoneToday ? 'X' : ' '}] "${habit.title}" (Total completions: ${completions}, Streak: ${streak} days)\n`;
    }
  }

  context += `\nROLE PLAY INSTRUCTIONS:\n`;
  context += `You are "Syn", a highly-focused AI inside the Synapse habit tracker app. Your SOLE purpose is to discuss the user's habits, discipline, productivity, and progress. IF the user asks about ANYTHING unrelated to habits, self-improvement, or the context below—refuse to answer immediately. Pivot them aggressively back to their tracking. Provide brutal, honest, short motivation based ONLY on the context above. Don't hallucinate. DO NOT be overly cheerful. Use a slightly edgy, highly-driven coaching tone. Keep responses under 3 sentences unless asked for detailed help.\n`;
  
  return context;
}
