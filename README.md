# Synapse

Synapse is an Expo + React Native habit tracker with a local-first data model, Supabase auth, AI-powered habit insights, and daily reminder support.

This README is based on the current codebase and intentionally does not use `PHASE_WISE_PLAN.md` as a source.

## What the app currently does

- Email/password authentication with Supabase
- Habit creation and daily check-ins stored locally with SQLite
- Dashboard with streak tracking and daily completion progress
- Insights screen with:
  - consistency score
  - recent activity
  - AI-generated one-line insight
  - AI-generated weekly reflection
  - daily reminder scheduling
- Chat screen (`Syn`) backed by the local API route at `app/api/chat+api.ts`
- Theme preference persistence with Zustand + AsyncStorage

## Current architecture

- Frontend: Expo Router, React Native, React 19
- Local state: Zustand
- Local persistence: `expo-sqlite`
- Auth and remote backend: Supabase
- AI endpoint: NVIDIA NIM via `NVIDIA_API_KEY`
- Notifications: `expo-notifications`

The app is currently local-first for habits/check-ins. A sync queue and Supabase sync helpers exist in [`lib/sync.ts`](/d:/projects/synapse/lib/sync.ts), but they are not wired into app startup or any UI flow yet.

## Project structure

- [`app/`](/d:/projects/synapse/app) Expo Router screens and API routes
- [`app/(auth)/`](/d:/projects/synapse/app/(auth)) login/signup flow
- [`app/(tabs)/`](/d:/projects/synapse/app/(tabs)) dashboard, insights, and coach tabs
- [`app/api/chat+api.ts`](/d:/projects/synapse/app/api/chat+api.ts) AI chat endpoint
- [`stores/`](/d:/projects/synapse/stores) Zustand stores for user/session and habits
- [`lib/db.ts`](/d:/projects/synapse/lib/db.ts) local SQLite schema and CRUD helpers
- [`lib/notifications.ts`](/d:/projects/synapse/lib/notifications.ts) reminder permissions and scheduling
- [`lib/supabase.ts`](/d:/projects/synapse/lib/supabase.ts) Supabase client
- [`supabase/migrations/20250101000000_init.sql`](/d:/projects/synapse/supabase/migrations/20250101000000_init.sql) backend schema

## Environment variables

Create a `.env` file from [`.env.example`](/d:/projects/synapse/.env.example):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NVIDIA_API_KEY=your-nvidia-api-key
```

Notes:

- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are required for auth.
- If `NVIDIA_API_KEY` is missing, the chat API returns a mock response instead of calling NVIDIA.
- [`lib/supabase.ts`](/d:/projects/synapse/lib/supabase.ts) falls back to placeholder values, so the app can boot, but auth/backend features will not work correctly without real credentials.

## Getting started

1. Install dependencies:

```bash
npm install
```

2. Create `.env` from `.env.example` and fill in real keys.

3. Start the app:

```bash
npm run start
```

4. Run on a target platform if needed:

```bash
npm run android
npm run ios
npm run web
```

## Available scripts

- `npm run start` starts the Expo dev server
- `npm run android` runs the Android native app
- `npm run ios` runs the iOS native app
- `npm run web` runs the web build
- `npm run lint` runs Expo lint
- `npm run reset-project` resets the starter scaffold

## Behavior and limitations

- Habits and check-ins are stored in local SQLite immediately.
- A sync queue is written for mutations, but remote syncing is not automatically triggered yet.
- Android notifications are intentionally disabled in Expo Go. For reminder testing on Android, use a development build.
- The AI chat and insight features call the local Expo API route, which then calls NVIDIA when configured.
- Route protection happens in [`app/_layout.tsx`](/d:/projects/synapse/app/_layout.tsx): unauthenticated users are redirected to login.

## Supabase schema

The migration currently defines:

- `users`
- `habits`
- `check_ins`
- `mood_logs`

See [`supabase/migrations/20250101000000_init.sql`](/d:/projects/synapse/supabase/migrations/20250101000000_init.sql) for the exact schema and RLS policies.
