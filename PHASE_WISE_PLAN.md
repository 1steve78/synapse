# Synapse Phase-Wise Learning Plan

This file is a practical roadmap to learn the project step by step.

## Phase 1: Project Overview

Goal:
Understand what the app does, how it runs, and which technologies it uses.

Read:
- `package.json`
- `app.json`
- `README.md`

Learn:
- What Expo is
- What React Native is
- What Expo Router is
- What scripts are available
- Which dependencies are core to the project

Outcome:
You should be able to explain the app in 2-3 lines and know how to run it.

## Phase 2: Routing and Navigation

Goal:
Understand how screens are organized and how navigation works.

Read:
- `app/_layout.tsx`
- `app/(tabs)/_layout.tsx`
- `app/(auth)/_layout.tsx`
- `app/(tabs)/index.tsx`
- `app/(tabs)/explore.tsx`
- `app/(tabs)/coach.tsx`
- `app/(auth)/login.tsx`

Learn:
- File-based routing in Expo Router
- Difference between auth screens and tab screens
- Root layout vs tab layout
- How route protection works

Outcome:
You should know how the app decides which screen a user sees.

## Phase 3: State Management

Goal:
Understand where app data lives and how it changes.

Read:
- `stores/useUserStore.ts`
- `stores/useHabitStore.ts`

Learn:
- Zustand basics
- Global state vs local component state
- Persisted state with AsyncStorage
- User settings, session, and reminder config
- Habit and check-in state flow

Outcome:
You should be able to trace how one user action updates app state.

## Phase 4: Local Database

Goal:
Understand how the app stores habit data locally.

Read:
- `lib/db.ts`

Learn:
- SQLite basics in Expo
- Creating tables
- Inserting data
- Reading data
- Updating and deleting records

Practice:
- Trace `addHabit`
- Trace `loadHabits`
- Trace `checkIn`
- Trace `removeCheckIn`

Outcome:
You should know where local habit data is stored and how it is fetched.

## Phase 5: Business Logic

Goal:
Understand the logic that powers streaks, summaries, and reports.

Read:
- `lib/streak.ts`
- `lib/weekly-reflection.ts`
- `lib/ai-context.ts`

Learn:
- How streaks are calculated
- How weekly reports are built
- How user context is prepared for AI
- How raw store data becomes useful app output

Outcome:
You should be able to explain how the app computes progress and summaries.

## Phase 6: Habits Flow End-to-End

Goal:
Understand the full feature flow from UI to store to database.

Trace:
- Habit creation
- Habit check-in
- Habit removal
- Progress display

Files:
- `app/(tabs)/index.tsx`
- `stores/useHabitStore.ts`
- `lib/db.ts`
- `lib/streak.ts`

Outcome:
You should be able to follow one feature across UI, store, and DB.

## Phase 7: Insights and Reflections

Goal:
Understand how the Explore screen works.

Read:
- `app/(tabs)/explore.tsx`
- `lib/weekly-reflection.ts`
- `lib/ai-context.ts`

Learn:
- Consistency score logic
- Weekly report visualization
- Reflection generation flow
- Reminder settings UI

Outcome:
You should understand how the app turns tracking data into insights.

## Phase 8: Syn Chatbot

Goal:
Understand how the chatbot works from input to API response.

Read:
- `app/(tabs)/coach.tsx`
- `app/api/chat+api.ts`
- `lib/ai-context.ts`

Learn:
- Chat UI state
- Typing bubble and response animation
- API request/response cycle
- How context is sent to the model
- Mock response vs real NVIDIA-backed response

Outcome:
You should be able to trace one user message through the full chat pipeline.

## Phase 9: Notifications

Goal:
Understand reminder notifications.

Read:
- `lib/notifications.ts`
- `app/_layout.tsx`
- `app/(tabs)/explore.tsx`

Learn:
- Permission request flow
- Scheduling daily reminders
- Notification tap handling
- Expo Go limitations vs dev build behavior

Outcome:
You should know when notifications work and how they are triggered.

## Phase 10: Authentication and Supabase

Goal:
Understand user auth and remote backend setup.

Read:
- `lib/supabase.ts`
- `app/(auth)/login.tsx`
- `app/_layout.tsx`
- `supabase/migrations/20250101000000_init.sql`

Learn:
- Supabase client setup
- Session retrieval
- Auth state listener
- Redirect logic after login/logout
- Database schema basics

Outcome:
You should understand how auth is connected to app routing.

## Phase 11: Theming and UI System

Goal:
Understand how the app handles colors, reusable UI, and appearance.

Read:
- `constants/Colors.ts`
- `constants/theme.ts`
- `hooks/use-color-scheme.ts`
- `hooks/use-theme-color.ts`
- `components/`

Learn:
- Light/dark theme handling
- Shared design values
- Reusable components
- Styling conventions used in this app

Outcome:
You should be able to add a new screen that matches the current design system.

## Phase 12: Project Mastery

Goal:
Move from understanding to confidently modifying the app.

Exercises:
- Add a new habit-related setting
- Add minute selection to reminders
- Add a new card to the Explore screen
- Change Syn's AI prompt behavior
- Add a new field in the local database
- Add a new tab or screen
- Fix one bug without help

Outcome:
You should be comfortable making feature changes on your own.

## Recommended Study Order

1. `package.json`
2. `app/_layout.tsx`
3. `app/(tabs)/_layout.tsx`
4. `stores/useUserStore.ts`
5. `stores/useHabitStore.ts`
6. `lib/db.ts`
7. `lib/streak.ts`
8. `app/(tabs)/index.tsx`
9. `app/(tabs)/explore.tsx`
10. `app/(tabs)/coach.tsx`
11. `app/api/chat+api.ts`
12. `lib/notifications.ts`
13. `lib/supabase.ts`
14. `app/(auth)/login.tsx`

## How To Use This Plan

- Finish one phase before jumping to the next
- Trace real code paths, not just file names
- Run the app while studying each feature
- Make tiny code changes after each phase
- Write your own notes in parallel

## Suggested Teaching Format

If we go through this together, use this pattern:

1. Read the files for one phase
2. Ask what each file does
3. Trace one real feature end-to-end
4. Make one small change
5. Review what changed and why

## Final Goal

By the end of this plan, you should be able to:

- Run the app confidently
- Explain the architecture clearly
- Add features safely
- Debug issues independently
- Understand both UI flow and data flow
