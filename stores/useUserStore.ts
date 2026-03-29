import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Session, User } from '@supabase/supabase-js';

type Theme = 'light' | 'dark' | 'system';

interface UserState {
  theme: Theme;
  session: Session | null;
  user: User | null;
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setSession: (session: Session | null) => void;
  setReminderConfig: (enabled: boolean, hour: number, minute: number) => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      theme: 'system',
      session: null,
      user: null,
      reminderEnabled: false,
      reminderHour: 20,
      reminderMinute: 0,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => {
        if (state.theme === 'dark') return { theme: 'light' };
        if (state.theme === 'light') return { theme: 'system' };
        return { theme: 'dark' };
      }),
      setSession: (session) => set({ session, user: session?.user || null }),
      setReminderConfig: (enabled, hour, minute) => set({ 
        reminderEnabled: enabled, 
        reminderHour: hour, 
        reminderMinute: minute 
      }),
    }),
    {
      name: 'user-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ 
        theme: state.theme, 
        reminderEnabled: state.reminderEnabled,
        reminderHour: state.reminderHour,
        reminderMinute: state.reminderMinute
      }),
    }
  )
);
