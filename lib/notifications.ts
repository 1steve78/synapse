import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

function isExpoGoAndroid() {
  return (
    Platform.OS === 'android' &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  );
}

// Lazy-load expo-notifications only when actually called.
// Importing it at the top level causes a fatal error in Expo Go (SDK 53+)
// because it auto-registers a push token listener the moment it's bundled.
async function getNotifications() {
  if (isExpoGoAndroid()) {
    throw new Error('expo-notifications is not supported in Expo Go on Android');
  }

  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  return Notifications;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (isExpoGoAndroid()) {
    return false;
  }

  try {
    const Notifications = await getNotifications();

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Daily Reminders',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (e) {
    console.warn('Notifications not supported in this environment:', e);
    return false;
  }
}

export async function scheduleDailyReminder(hour: number, minute: number, enabled: boolean) {
  if (isExpoGoAndroid()) {
    return;
  }

  try {
    const Notifications = await getNotifications();

    // Always clear previous schedules to avoid duplicates
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!enabled) return;

    const titles = [
      'Syn is watching 👀',
      'Time to check in 🔥',
      'Protect your streak 🛡️',
      'Daily Roundup Time',
    ];
    const bodies = [
      "Don't lose momentum. Log your habits for today!",
      'It takes 5 seconds to track, but builds a lifetime of discipline.',
      "Did you hit your goals today? Let's check in.",
      'A quick habit check-in is all it takes to keep the streak going.',
    ];

    const randomIndex = Math.floor(Math.random() * titles.length);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: titles[randomIndex],
        body: bodies[randomIndex],
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
  } catch (e) {
    console.warn('Could not schedule notification:', e);
  }
}

export async function setupNotificationResponseListener(onTap: () => void) {
  if (isExpoGoAndroid()) {
    return null;
  }

  try {
    const Notifications = await getNotifications();
    return Notifications.addNotificationResponseReceivedListener(() => onTap());
  } catch {
    return null;
  }
}
