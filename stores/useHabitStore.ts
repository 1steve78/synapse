import { create } from 'zustand';
import * as Crypto from 'expo-crypto';
import { getLocalHabits, addLocalHabit, addLocalCheckIn, getLocalCheckIns, removeLocalCheckIn } from '../lib/db';

export interface Habit {
  id: string;
  title: string;
  type: string;
  updated_at: number;
  status: string;
}

export interface CheckIn {
  id: string;
  habit_id: string;
  date_str: string;
  value: number;
  updated_at: number;
}

interface HabitState {
  habits: Habit[];
  checkIns: CheckIn[];
  isLoading: boolean;
  loadHabits: () => Promise<void>;
  addHabit: (title: string, type?: string) => Promise<void>;
  checkIn: (habitId: string, dateStr: string, value?: number) => Promise<void>;
  removeCheckIn: (habitId: string, dateStr: string) => Promise<void>;
}

export const useHabitStore = create<HabitState>((set, get) => ({
  habits: [],
  checkIns: [],
  isLoading: false,
  
  loadHabits: async () => {
    set({ isLoading: true });
    try {
      const habits = await getLocalHabits() as Habit[];
      const checkIns = await getLocalCheckIns() as CheckIn[];
      set({ habits, checkIns, isLoading: false });
    } catch (e) {
      console.error('Failed to load local DB', e);
      set({ isLoading: false });
    }
  },
  
  addHabit: async (title: string, type = 'boolean') => {
    const id = Crypto.randomUUID();
    await addLocalHabit(id, title, type);
    await get().loadHabits();
  },
  
  checkIn: async (habitId: string, dateStr: string, value = 1) => {
    const id = `${habitId}_${dateStr}`;
    await addLocalCheckIn(id, habitId, dateStr, value);
    await get().loadHabits();
  },
  
  removeCheckIn: async (habitId: string, dateStr: string) => {
    const id = `${habitId}_${dateStr}`;
    await removeLocalCheckIn(id);
    await get().loadHabits();
  }
}));
