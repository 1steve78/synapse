import { StyleSheet, Text, View, ScrollView, TouchableOpacity, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useUserStore } from '../../stores/useUserStore';
import { useHabitStore } from '../../stores/useHabitStore';
import { useEffect } from 'react';
import { Link } from 'expo-router';
import { Colors } from '../../constants/Colors';
import Animated, { FadeInDown, FadeOut, Layout, useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { getTodayStr, calculateGlobalStreak, formatStreak } from '../../lib/streak';

export default function DashboardScreen() {
  const systemColorScheme = useColorScheme();
  const { theme, toggleTheme, user } = useUserStore();
  const { habits, checkIns, loadHabits, checkIn, removeCheckIn } = useHabitStore();
  
  const isDark = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const styles = getStyles(colors);

  useEffect(() => {
    loadHabits();
  }, []);

  const todayStr = getTodayStr();
  const globalStreak = calculateGlobalStreak(checkIns);
  
  const todayCheckIns = checkIns.filter(c => c.date_str === todayStr);
  const completedCount = habits.length > 0 ? todayCheckIns.filter(c => habits.some(h => h.id === c.habit_id)).length : 0;
  const progressPercent = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  const handleToggle = (habitId: string, isChecked: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isChecked) {
      removeCheckIn(habitId, todayStr);
    } else {
      checkIn(habitId, todayStr);
    }
  };

  const currentHour = new Date().getHours();
  const greetingText = currentHour < 12 ? 'Good morning,' : currentHour < 18 ? 'Good afternoon,' : 'Good evening,';
  
  let displayName = 'Guest';
  if (user?.email) {
    const namePart = user.email.split('@')[0];
    displayName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={FadeInDown.duration(400).delay(100)}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.greeting}>{greetingText}</Text>
              <Text style={styles.name}>{displayName}</Text>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity onPress={toggleTheme} style={styles.themeToggle}>
                <Ionicons name={theme === 'dark' ? 'moon' : theme === 'light' ? 'sunny' : 'contrast'} size={18} color={colors.primary} />
              </TouchableOpacity>
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={16} color={colors.primary} />
                <Text style={styles.streakText}>{formatStreak(globalStreak)}</Text>
              </View>
            </View>
          </View>

          {/* Progress Card */}
          <View style={styles.progressCard}>
            <View style={styles.progressInfo}>
              <Text style={styles.progressTitle}>Daily Goal</Text>
              <Text style={styles.progressSubtitle}>
                {progressPercent === 100 ? "You're on fire today!" : "Keep it up, coach is watching."}
              </Text>
            </View>
            {/* Simple Progress Bar */}
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${progressPercent}%` }]} />
            </View>
            <Text style={styles.progressPercent}>{progressPercent}% Complete</Text>
          </View>
        </Animated.View>

        {/* Habits List */}
        <Animated.View entering={FadeInDown.duration(400).delay(200)} style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Today's Habits</Text>
        </Animated.View>
        
        {habits.length === 0 ? (
          <Animated.Text entering={FadeInDown.delay(300)} style={styles.emptyText}>
            No habits added yet. Let's build some momentum!
          </Animated.Text>
        ) : (
          habits.map((habit, index) => {
            const isChecked = todayCheckIns.some(c => c.habit_id === habit.id);
            return (
              <HabitCard 
                key={habit.id}
                title={habit.title} 
                checked={isChecked} 
                colors={colors} 
                delay={300 + index * 100}
                onToggle={() => handleToggle(habit.id, isChecked)} 
              />
            );
          })
        )}
        
      </ScrollView>

      {/* Floating Action Button */}
      <Link href="/modal" asChild>
        <TouchableOpacity style={styles.fab}>
          <Ionicons name="add" size={32} color="#111111" />
        </TouchableOpacity>
      </Link>
    </View>
  );
}

function HabitCard({ title, checked, colors, delay, onToggle }: { title: string; checked: boolean; colors: any; delay: number; onToggle: () => void }) {
  const styles = getStyles(colors);
  
  // Micro-animations
  const scale = useSharedValue(1);
  const opacity = useSharedValue(checked ? 0.6 : 1);

  useEffect(() => {
    opacity.value = withTiming(checked ? 0.6 : 1, { duration: 200 });
  }, [checked]);

  const animatedCheckStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const animatedCardStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  const handlePressIn = () => {
    scale.value = withSpring(0.8);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1);
    onToggle();
  };

  return (
    <Animated.View 
      entering={FadeInDown.duration(400).delay(delay).springify()} 
      exiting={FadeOut}
      layout={Layout.springify()}
      style={animatedCardStyle}
    >
      <TouchableOpacity 
        style={[styles.habitCard, checked && styles.habitCardChecked]} 
        activeOpacity={0.9}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <View style={styles.habitLeft}>
          <Animated.View style={[styles.checkbox, checked && styles.checkboxChecked, animatedCheckStyle]}>
            {checked && <Ionicons name="checkmark" size={16} color={colors.background} />}
          </Animated.View>
          <Text style={[styles.habitTitle, checked && styles.habitTitleChecked]}>{title}</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

type ColorsType = typeof Colors.dark;

const getStyles = (colors: ColorsType) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 24,
    paddingTop: 80,
    paddingBottom: 120, // space for FAB
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 40,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeToggle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryGhost,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  greeting: {
    fontSize: 16,
    color: colors.textMuted,
    fontFamily: 'System', 
  },
  name: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.text,
    marginTop: 4,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryGhost,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  streakText: {
    color: colors.primary,
    fontWeight: '700',
    marginLeft: 6,
    fontSize: 14,
  },
  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    marginBottom: 40,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressInfo: {
    marginBottom: 20,
  },
  progressTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  progressSubtitle: {
    color: colors.primary,
    fontSize: 14,
    marginTop: 4,
    opacity: 0.9,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: colors.background === '#0e0e0e' ? '#000000' : '#f0f0f0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  progressPercent: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 16,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 20,
  },
  habitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: 20,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  habitCardChecked: {
    backgroundColor: colors.surfaceSelected,
    borderColor: colors.primaryGhost,
  },
  habitLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  habitTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  habitTitleChecked: {
    color: colors.textDisabled,
    textDecorationLine: 'line-through',
  },
  fab: {
    position: 'absolute',
    bottom: 100,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.dark.primary, // always use full yellow for fab
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  }
});
