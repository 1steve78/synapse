import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Colors } from '../../constants/Colors';
import { generatePromptContext } from '../../lib/ai-context';
import { apiFetch, friendlyError, getChatApiUrl } from '../../lib/api';
import { callNvidiaDirect } from '../../lib/nvidia';
import { requestNotificationPermission, scheduleDailyReminder } from '../../lib/notifications';
import { calculateGlobalStreak, getTodayStr } from '../../lib/streak';
import { buildWeeklyReport, generateWeeklyReflectionContext } from '../../lib/weekly-reflection';
import { useHabitStore } from '../../stores/useHabitStore';
import { useUserStore } from '../../stores/useUserStore';

export default function InsightsScreen() {
  const systemColorScheme = useColorScheme();
  const { theme } = useUserStore();
  const { habits, checkIns } = useHabitStore();
  const { reminderEnabled, reminderHour, reminderMinute, setReminderConfig } = useUserStore();

  const isDark = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const styles = getStyles(colors);

  const [insight, setInsight] = useState<string | null>(null);
  const [loadingInsight, setLoadingInsight] = useState(false);
  const [weeklyReflection, setWeeklyReflection] = useState<string | null>(null);
  const [loadingReflection, setLoadingReflection] = useState(false);

  // ─── Reminder helpers ────────────────────────────────────────────────────────
  const handleToggleReminder = async () => {
    if (!reminderEnabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert(
          'Permission Denied',
          'Please enable notifications in your OS settings to use this feature.',
        );
        return;
      }
      setReminderConfig(true, reminderHour, reminderMinute);
      await scheduleDailyReminder(reminderHour, reminderMinute, true);
    } else {
      setReminderConfig(false, reminderHour, reminderMinute);
      await scheduleDailyReminder(reminderHour, reminderMinute, false);
    }
  };

  const handleChangeTime = async (direction: 'up' | 'down') => {
    let newHour = direction === 'up' ? reminderHour + 1 : reminderHour - 1;
    if (newHour > 23) newHour = 0;
    if (newHour < 0) newHour = 23;
    setReminderConfig(reminderEnabled, newHour, reminderMinute);
    if (reminderEnabled) await scheduleDailyReminder(newHour, reminderMinute, true);
  };

  const formatTime = (h: number, m: number) => {
    const period = h >= 12 ? 'PM' : 'AM';
    const displayHour = h % 12 === 0 ? 12 : h % 12;
    return `${displayHour}:${m.toString().padStart(2, '0')} ${period}`;
  };

  // ─── AI helper: send a chat request (dev proxy or direct) ─────────────────
  const sendChatRequest = async (messages: { role: 'user' | 'assistant'; content: string }[], context: string) => {
    const chatUrl = getChatApiUrl();
    if (chatUrl) {
      console.log('[Insights] Using dev proxy:', chatUrl);
      const { data, error } = await apiFetch<{ content?: string; error?: string }>(chatUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, context }),
      });
      if (error) throw new Error(error);
      return data?.content ?? null;
    } else {
      console.log('[Insights] Production mode – calling NVIDIA directly.');
      const { content, error } = await callNvidiaDirect(messages, context);
      if (error) throw new Error(error);
      return content;
    }
  };

  // ─── AI Insight ──────────────────────────────────────────────────────────────
  const handleGetInsight = async () => {
    setLoadingInsight(true);
    try {
      const content = await sendChatRequest(
        [{ role: 'user', content: 'In one short sentence, summarize my current habit progress.' }],
        generatePromptContext(),
      );
      setInsight(content ?? 'No insight returned.');
    } catch (err: any) {
      console.error('[Insights] AI Insight error:', err?.message ?? err);
      setInsight(friendlyError(err?.message));
    } finally {
      setLoadingInsight(false);
    }
  };

  // ─── Weekly Reflection ───────────────────────────────────────────────────────
  const handleGetWeeklyReflection = async () => {
    setLoadingReflection(true);
    try {
      const report = buildWeeklyReport(habits, checkIns);
      const contextStr = generateWeeklyReflectionContext(report, habits);
      const content = await sendChatRequest(
        [{ role: 'user', content: 'Write my weekly reflection based on the data.' }],
        contextStr,
      );
      setWeeklyReflection(content ?? 'No reflection returned.');
    } catch (err: any) {
      console.error('[Insights] Weekly Reflection error:', err?.message ?? err);
      setWeeklyReflection(friendlyError(err?.message));
    } finally {
      setLoadingReflection(false);
    }
  };

  // ─── Stats ───────────────────────────────────────────────────────────────────
  const totalHabits = habits.length;
  const totalCheckIns = checkIns.length;
  const todayStr = getTodayStr();
  const globalStreak = calculateGlobalStreak(checkIns);
  const completedToday = totalHabits > 0
    ? checkIns.filter(c => c.date_str === todayStr && habits.some(h => h.id === c.habit_id)).length
    : 0;

  let consistencyScore = 0;
  if (totalHabits > 0 && totalCheckIns > 0) {
    const dates = checkIns.map(c => new Date(c.date_str).getTime());
    const oldest = Math.min(...dates);
    const daysDiff = Math.max(1, Math.floor((new Date(todayStr).getTime() - oldest) / 86400000) + 1);
    consistencyScore = Math.min(100, Math.round((totalCheckIns / (daysDiff * totalHabits)) * 100));
  }

  const weeklyReport = buildWeeklyReport(habits, checkIns);

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <Animated.ScrollView
      entering={FadeInDown.duration(400)}
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIconWrapper}>
          <Ionicons name="stats-chart" size={24} color={colors.primary} />
        </View>
        <Text style={styles.headerTitle}>Insights</Text>
      </View>

      {/* Hero — Consistency Score */}
      <View style={styles.heroCard}>
        <Text style={styles.heroLabel}>Consistency Score</Text>
        <View style={styles.heroValueContainer}>
          <Text style={styles.heroValue}>{consistencyScore}%</Text>
          {consistencyScore > 50 && (
            <Ionicons name="trending-up" size={24} color={colors.primary} style={{ marginLeft: 8 }} />
          )}
        </View>
        <Text style={styles.heroSub}>Based on all-time tracking data</Text>
      </View>

      {/* Syn's Insight */}
      <Text style={styles.sectionTitle}>Syn's Insight</Text>
      <TouchableOpacity
        style={styles.insightCard}
        onPress={!loadingInsight ? handleGetInsight : undefined}
        disabled={loadingInsight}
        activeOpacity={0.7}
      >
        {loadingInsight ? (
          <ActivityIndicator color={colors.primary} />
        ) : insight ? (
          <Animated.View entering={FadeInDown} style={styles.insightContent}>
            <Ionicons name="sparkles" size={20} color={colors.primary} style={styles.insightIcon} />
            <Text style={styles.insightText}>{insight}</Text>
          </Animated.View>
        ) : (
          <View style={styles.insightContent}>
            <Ionicons name="chatbubbles" size={20} color={colors.textMuted} style={styles.insightIcon} />
            <Text style={styles.insightPlaceholder}>Tap to generate AI insight</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Weekly Reflection */}
      <Text style={styles.sectionTitle}>Weekly Reflection</Text>
      <View style={styles.weeklyCard}>

        {/* 7-day bar chart */}
        <View style={styles.weeklyBars}>
          {weeklyReport.days.map((day) => (
            <View key={day.dateStr} style={styles.weeklyBarCol}>
              <View style={styles.weeklyBarBg}>
                <View
                  style={[
                    styles.weeklyBarFill,
                    { height: `${Math.max(4, Math.round(day.rate * 100))}%` },
                  ]}
                />
              </View>
              <Text style={styles.weeklyBarLabel}>{day.label}</Text>
            </View>
          ))}
        </View>

        {/* Stats row */}
        <View style={styles.weeklyStatsRow}>
          <View style={styles.weeklyStat}>
            <Text style={styles.weeklyStatNum}>{weeklyReport.weeklyCompletionRate}%</Text>
            <Text style={styles.weeklyStatLabel}>This week</Text>
          </View>
          {weeklyReport.bestDay && (
            <View style={styles.weeklyStat}>
              <Text style={styles.weeklyStatNum}>{weeklyReport.bestDay.label}</Text>
              <Text style={styles.weeklyStatLabel}>Best day</Text>
            </View>
          )}
          {weeklyReport.worstDay && weeklyReport.worstDay.dateStr !== weeklyReport.bestDay?.dateStr && (
            <View style={styles.weeklyStat}>
              <Text style={[styles.weeklyStatNum, { color: colors.textMuted }]}>
                {weeklyReport.worstDay.label}
              </Text>
              <Text style={styles.weeklyStatLabel}>Weakest day</Text>
            </View>
          )}
          {weeklyReport.mostConsistentHabit && (
            <View style={[styles.weeklyStat, { flex: 2 }]}>
              <Text style={styles.weeklyStatNum} numberOfLines={1}>
                {weeklyReport.mostConsistentHabit}
              </Text>
              <Text style={styles.weeklyStatLabel}>Top habit</Text>
            </View>
          )}
        </View>

        {/* Most missed habit row (only if different from top) */}
        {weeklyReport.mostMissedHabit && (
          <View style={styles.missedHabitRow}>
            <Ionicons name="alert-circle-outline" size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={styles.missedHabitText}>
              Needs work:{' '}
              <Text style={{ fontWeight: '700', color: colors.text }}>
                {weeklyReport.mostMissedHabit}
              </Text>
            </Text>
          </View>
        )}

        {/* AI Reflection */}
        {weeklyReflection ? (
          <Animated.View entering={FadeInDown} style={styles.reflectionResult}>
            <View style={styles.reflectionResultHeader}>
              <Ionicons name="sparkles" size={16} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={styles.reflectionResultTitle}>Syn</Text>
              {/* Allow regeneration */}
              <TouchableOpacity
                onPress={!loadingReflection ? handleGetWeeklyReflection : undefined}
                style={styles.regenerateBtn}
                disabled={loadingReflection}
              >
                {loadingReflection ? (
                  <ActivityIndicator size="small" color={colors.textMuted} />
                ) : (
                  <Ionicons name="refresh" size={14} color={colors.textMuted} />
                )}
              </TouchableOpacity>
            </View>
            <Text style={styles.reflectionText}>{weeklyReflection}</Text>
          </Animated.View>
        ) : (
          <TouchableOpacity
            style={[styles.reflectionBtn, loadingReflection && { opacity: 0.6 }]}
            onPress={!loadingReflection ? handleGetWeeklyReflection : undefined}
            activeOpacity={0.7}
            disabled={loadingReflection}
          >
            {loadingReflection ? (
              <ActivityIndicator size="small" color={colors.background} />
            ) : (
              <View style={styles.reflectionBtnContent}>
                <Ionicons name="flash" size={16} color={colors.background} style={{ marginRight: 8 }} />
                <Text style={styles.reflectionBtnLabel}>Get Weekly Reflection</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Daily Reminders */}
      <Text style={styles.sectionTitle}>Daily Reminders</Text>
      <View style={styles.reminderCard}>
        <View style={styles.reminderHeader}>
          <View style={styles.reminderTextGroup}>
            <Ionicons
              name="notifications"
              size={20}
              color={reminderEnabled ? colors.primary : colors.textMuted}
              style={{ marginRight: 8 }}
            />
            <Text style={styles.reminderTitle}>
              {reminderEnabled ? 'Syn is watching' : 'Reminders off'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.toggleBtn, reminderEnabled && styles.toggleBtnActive]}
            onPress={handleToggleReminder}
          >
            <View style={[styles.toggleKnob, reminderEnabled && styles.toggleKnobActive]} />
          </TouchableOpacity>
        </View>

        {reminderEnabled && (
          <Animated.View entering={FadeInDown} style={styles.reminderTimeRow}>
            <Text style={styles.reminderSub}>Alert me at:</Text>
            <View style={styles.timeControl}>
              <TouchableOpacity onPress={() => handleChangeTime('down')} style={styles.timeBtn}>
                <Ionicons name="remove" size={18} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.timeDisplay}>{formatTime(reminderHour, reminderMinute)}</Text>
              <TouchableOpacity onPress={() => handleChangeTime('up')} style={styles.timeBtn}>
                <Ionicons name="add" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </View>

      {/* Overview Stats Grid */}
      <Text style={styles.sectionTitle}>Overview</Text>
      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Ionicons name="list" size={20} color={colors.textDisabled} />
          <Text style={styles.statNumber}>{totalHabits}</Text>
          <Text style={styles.statLabel}>Active Habits</Text>
        </View>
        <View style={styles.statBox}>
          <Ionicons name="checkmark-circle" size={20} color={colors.textDisabled} />
          <Text style={styles.statNumber}>{totalCheckIns}</Text>
          <Text style={styles.statLabel}>Total Checks</Text>
        </View>
        <View style={styles.statBox}>
          <Ionicons name="calendar" size={20} color={colors.textDisabled} />
          <Text style={styles.statNumber}>{completedToday}</Text>
          <Text style={styles.statLabel}>Done Today</Text>
        </View>
        <View style={styles.statBox}>
          <Ionicons name="flame" size={20} color={colors.primary} />
          <Text style={styles.statNumber}>{globalStreak}</Text>
          <Text style={styles.statLabel}>Day Streak</Text>
        </View>
      </View>

      {/* Recent Activity */}
      <Text style={styles.sectionTitle}>Recent Activity</Text>
      <View style={styles.activityCard}>
        {checkIns.length === 0 ? (
          <Text style={styles.emptyText}>
            No check-ins yet. Start checking off habits to see data!
          </Text>
        ) : (
          [...checkIns]
            .reverse()
            .slice(0, 5)
            .map((checkIn, i) => {
              const h = habits.find(h => h.id === checkIn.habit_id);
              if (!h) return null;
              return (
                <Animated.View
                  entering={FadeInDown.delay(100 + i * 100)}
                  key={checkIn.id}
                  style={[styles.activityRow, i > 0 && styles.activityRowBorder]}
                >
                  <View style={styles.activityDot} />
                  <View style={styles.activityTextContent}>
                    <Text style={styles.activityTitle}>{h.title}</Text>
                    <Text style={styles.activityDate}>{checkIn.date_str}</Text>
                  </View>
                </Animated.View>
              );
            })
        )}
      </View>
    </Animated.ScrollView>
  );
}

type ColorsType = typeof Colors.dark;

const getStyles = (colors: ColorsType) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 24,
      paddingTop: Platform.OS === 'ios' ? 60 : 80,
      paddingBottom: 100,
    },

    // Header
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 32,
    },
    headerIconWrapper: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primaryGhost,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.text,
    },

    // Hero
    heroCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      marginBottom: 32,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    heroLabel: {
      fontSize: 16,
      color: colors.textMuted,
      fontWeight: '600',
      marginBottom: 8,
    },
    heroValueContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    heroValue: {
      fontSize: 48,
      fontWeight: '800',
      color: colors.text,
    },
    heroSub: {
      fontSize: 13,
      color: colors.textDisabled,
    },

    // Section title
    sectionTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 16,
    },

    // Coach Insight
    insightCard: {
      backgroundColor: colors.primaryGhost,
      borderRadius: 16,
      padding: 20,
      marginBottom: 32,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      minHeight: 70,
      justifyContent: 'center',
    },
    insightContent: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    insightIcon: {
      marginRight: 12,
      marginTop: 2,
    },
    insightText: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '500',
    },
    insightPlaceholder: {
      flex: 1,
      color: colors.textMuted,
      fontSize: 15,
      fontStyle: 'italic',
      marginTop: 2,
    },

    // Weekly card
    weeklyCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 32,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 16,
    },

    // Bar chart
    weeklyBars: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      height: 80,
    },
    weeklyBarCol: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    weeklyBarBg: {
      width: '60%',
      height: 60,
      backgroundColor: colors.border,
      borderRadius: 4,
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    weeklyBarFill: {
      width: '100%',
      backgroundColor: colors.primary,
      borderRadius: 4,
    },
    weeklyBarLabel: {
      fontSize: 10,
      color: colors.textMuted,
      fontWeight: '600',
    },

    // Stats row
    weeklyStatsRow: {
      flexDirection: 'row',
      gap: 8,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    weeklyStat: {
      flex: 1,
      gap: 2,
    },
    weeklyStatNum: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    weeklyStatLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '500',
    },

    // Most missed habit row
    missedHabitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    missedHabitText: {
      fontSize: 13,
      color: colors.textMuted,
      flex: 1,
    },

    // AI Reflection button (before generated)
    reflectionBtn: {
      backgroundColor: colors.primary,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    reflectionBtnContent: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    reflectionBtnLabel: {
      color: colors.background,
      fontSize: 15,
      fontWeight: '700',
    },

    // AI Reflection result (after generated)
    reflectionResult: {
      backgroundColor: colors.primaryGhost,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      gap: 10,
    },
    reflectionResultHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    reflectionResultTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
      flex: 1,
    },
    regenerateBtn: {
      padding: 4,
    },
    reflectionText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 22,
      fontWeight: '400',
    },

    // Reminder
    reminderCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 20,
      marginBottom: 32,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reminderHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    reminderTextGroup: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    reminderTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    toggleBtn: {
      width: 50,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.borderStrong,
      padding: 3,
      justifyContent: 'center',
    },
    toggleBtnActive: {
      backgroundColor: colors.primary,
    },
    toggleKnob: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.background,
      transform: [{ translateX: 0 }],
    },
    toggleKnobActive: {
      transform: [{ translateX: 20 }],
    },
    reminderTimeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 20,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    reminderSub: {
      color: colors.textMuted,
      fontSize: 14,
    },
    timeControl: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    timeBtn: {
      padding: 8,
      paddingHorizontal: 12,
    },
    timeDisplay: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
      paddingHorizontal: 8,
    },

    // Stats grid
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginBottom: 32,
    },
    statBox: {
      width: '48%',
      backgroundColor: colors.surface,
      padding: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statNumber: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.text,
      marginTop: 12,
      marginBottom: 4,
    },
    statLabel: {
      fontSize: 13,
      color: colors.textMuted,
      fontWeight: '500',
    },

    // Recent activity
    activityCard: {
      backgroundColor: colors.surface,
      borderRadius: 24,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
    },
    activityRowBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    activityDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.primary,
      marginRight: 16,
    },
    activityTextContent: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    activityTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    activityDate: {
      fontSize: 13,
      color: colors.textMuted,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
      fontStyle: 'italic',
      textAlign: 'center',
    },
  });
