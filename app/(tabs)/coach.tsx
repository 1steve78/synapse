import { Ionicons } from '@expo/vector-icons';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { generatePromptContext } from '../../lib/ai-context';
import { apiFetch, friendlyError, getChatApiUrl } from '../../lib/api';
import { callNvidiaDirect } from '../../lib/nvidia';
import { useUserStore } from '../../stores/useUserStore';

const TYPING_INTERVAL_MS = 16;
const THINKING_DOTS_INTERVAL_MS = 350;
const IOS_TAB_BAR_CLEARANCE = 88;
const ANDROID_TAB_BAR_CLEARANCE = 72;

export default function CoachScreen() {
  const systemColorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useUserStore();
  const isDark = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';
  const colors = isDark ? Colors.dark : Colors.light;
  const styles = getStyles(colors, isDark);
  const tabBarClearance = Math.max(
    tabBarHeight,
    Platform.OS === 'ios' ? IOS_TAB_BAR_CLEARANCE : ANDROID_TAB_BAR_CLEARANCE
  );
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingText, setTypingText] = useState('');
  const [thinkingDots, setThinkingDots] = useState('.');
  const scrollViewRef = useRef<ScrollView>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thinkingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  const [messages, setMessages] = useState<{id: number|string, role: string, text: string}[]>([
    {
      id: 1,
      role: 'assistant',
      text: "Hey! I'm Syn. I have full context on your habits. How can I help you today?",
    }
  ]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (thinkingIntervalRef.current) clearInterval(thinkingIntervalRef.current);
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollToBottom = () => scrollViewRef.current?.scrollToEnd({ animated: true });

  const animateAssistantMessage = (fullText: string) =>
    new Promise<void>((resolve) => {
      let index = 0;
      setTypingText('');

      const tick = () => {
        index += 1;
        setTypingText(fullText.slice(0, index));
        scrollToBottom();

        if (index < fullText.length) {
          typingTimeoutRef.current = setTimeout(tick, TYPING_INTERVAL_MS);
          return;
        }

        setMessages(prev => [...prev, { id: Date.now(), role: 'assistant', text: fullText }]);
        setTypingText('');
        resolve();
      };

      typingTimeoutRef.current = setTimeout(tick, TYPING_INTERVAL_MS);
    });

  const startThinkingBubble = () => {
    setTypingText('');
    setThinkingDots('.');
    if (thinkingIntervalRef.current) clearInterval(thinkingIntervalRef.current);
    thinkingIntervalRef.current = setInterval(() => {
      setThinkingDots(prev => (prev.length >= 3 ? '.' : `${prev}.`));
      scrollToBottom();
    }, THINKING_DOTS_INTERVAL_MS);
  };

  const stopThinkingBubble = () => {
    if (thinkingIntervalRef.current) {
      clearInterval(thinkingIntervalRef.current);
      thinkingIntervalRef.current = null;
    }
    setThinkingDots('.');
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;

    const userMessage = { id: Date.now(), role: 'user', text: inputText.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInputText('');
    setIsTyping(true);
    startThinkingBubble();
    setTimeout(scrollToBottom, 100);

    try {
      const contextStr = generatePromptContext();
      const apiMessages = newMessages
        .slice(-20) // cap history to avoid large payloads
        .map(m => ({ role: m.role as 'user' | 'assistant', content: m.text }));

      let assistantText: string;
      const chatUrl = getChatApiUrl();

      if (chatUrl) {
        // ── Development: proxy via Expo Router API route ──────────────────
        console.log('[Coach] Using dev proxy:', chatUrl);
        const { data, error } = await apiFetch<{ content?: string; error?: string }>(chatUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: apiMessages, context: contextStr }),
        });
        if (error) {
          assistantText = friendlyError(error);
        } else {
          assistantText = data?.content ?? "Syn couldn't put together a reply just now.";
        }
      } else {
        // ── Production: call NVIDIA NIM directly from the device ──────────
        console.log('[Coach] Production mode – calling NVIDIA directly.');
        const { content, error } = await callNvidiaDirect(apiMessages, contextStr);
        assistantText = error ? friendlyError(error) : (content ?? "Syn couldn't put together a reply just now.");
      }

      stopThinkingBubble();
      await animateAssistantMessage(assistantText);
    } catch (err: any) {
      console.error('[Coach] Unexpected error:', err?.message ?? err);
      stopThinkingBubble();
      await animateAssistantMessage(friendlyError(err?.message));
    } finally {
      stopThinkingBubble();
      setIsTyping(false);
      setTimeout(scrollToBottom, 100);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 8 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="sparkles" size={20} color={colors.primary} />
        </View>
        <Text style={styles.headerTitle}>Syn</Text>
      </View>

      {/* Chat Area */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.chatArea}
        contentContainerStyle={[
          styles.chatContent,
          { paddingBottom: keyboardVisible ? 24 : tabBarClearance + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg) => (
          <View
            key={msg.id}
            style={[
              styles.messageWrapper,
              msg.role === 'user' ? styles.messageWrapperUser : styles.messageWrapperAssistant,
            ]}
          >
            {msg.role === 'assistant' && (
              <View style={styles.avatarAssistant}>
                <Ionicons name="hardware-chip" size={14} color={colors.background} />
              </View>
            )}
            <View
              style={[
                styles.messageBubble,
                msg.role === 'user' ? styles.messageBubbleUser : styles.messageBubbleAssistant,
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  msg.role === 'user' ? styles.messageTextUser : styles.messageTextAssistant,
                ]}
              >
                {msg.text}
              </Text>
            </View>
          </View>
        ))}

        {isTyping && (
          <View style={[styles.messageWrapper, styles.messageWrapperAssistant]}>
            <View style={styles.avatarAssistant}>
              <Ionicons name="hardware-chip" size={14} color={colors.background} />
            </View>
            <View style={[styles.messageBubble, styles.messageBubbleAssistant]}>
              <Text style={[styles.messageText, styles.messageTextAssistant]}>
                {typingText ? (
                  <>
                    {typingText}
                    <Text style={styles.typingCursor}>|</Text>
                  </>
                ) : (
                  <Text style={styles.thinkingDots}>{thinkingDots}</Text>
                )}
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Composer */}
      <View
        style={[
          styles.inputContainer,
          {
            marginBottom: keyboardVisible ? Math.max(insets.bottom, 8) : tabBarClearance,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Ask Syn..."
            placeholderTextColor={colors.textDisabled}
            value={inputText}
            onChangeText={setInputText}
            editable={!isTyping}
            multiline
            maxLength={500}
            accessibilityLabel="Message input"
          />
          <TouchableOpacity
            style={[styles.sendButton, isTyping && { opacity: 0.5 }]}
            onPress={handleSend}
            disabled={isTyping}
            accessibilityLabel="Send message"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-up" size={20} color={colors.background} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

type ColorsType = typeof Colors.dark;

const getStyles = (colors: ColorsType, isDark: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
    zIndex: 10,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryGhost,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: 24,
    paddingTop: 20,
  },
  messageWrapper: {
    flexDirection: 'row',
    marginBottom: 20,
    alignItems: 'flex-end',
  },
  messageWrapperAssistant: {
    justifyContent: 'flex-start',
  },
  messageWrapperUser: {
    justifyContent: 'flex-end',
  },
  avatarAssistant: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  messageBubbleAssistant: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  messageBubbleUser: {
    backgroundColor: colors.primaryGhost,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  messageTextAssistant: {
    color: colors.text,
  },
  messageTextUser: {
    color: colors.text,
  },
  typingCursor: {
    color: colors.primary,
    fontWeight: '700',
  },
  thinkingDots: {
    color: colors.primary,
    fontSize: 20,
    letterSpacing: 2,
    fontWeight: '700',
  },

  // ── Floating input ──────────────────────────────────────────────────────────
  inputContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.background,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    // Shadow for the floating effect
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0.4 : 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    maxHeight: 100,
    minHeight: 40,
    paddingTop: 10,
    paddingBottom: 10,
    textAlignVertical: 'top',
    includeFontPadding: false,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});
