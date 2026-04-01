import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { supabase } from '../../lib/supabase';
import { useUserStore } from '../../stores/useUserStore';

// Floating orb for atmospheric background
function Orb({ style, colors, delay = 0 }: { style: any; colors: readonly [string, string, ...string[]]; delay?: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, { toValue: 1, duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 4500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -20] });
  const opacity = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.28, 0.5, 0.28] });
  return (
    <Animated.View style={[style, { transform: [{ translateY }], opacity }]}>
      <LinearGradient colors={colors} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

// Pulsing ring behind icon
function PulseRing({ isDark }: { isDark: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 2400, easing: Easing.out(Easing.quad), useNativeDriver: true })
    ).start();
  }, []);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] });
  const opacity = pulse.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 0.1, 0] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 1.5,
        borderColor: isDark ? '#FFE135' : '#D4B800',
        transform: [{ scale }],
        opacity,
      }}
    />
  );
}

export default function LoginScreen() {
  const systemColorScheme = useColorScheme();
  const { theme } = useUserStore();
  const isDark = theme === 'system' ? systemColorScheme === 'dark' : theme === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const fadeIn = useRef(new Animated.Value(0)).current;
  const slideUp = useRef(new Animated.Value(36)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeIn, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(slideUp, { toValue: 0, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);

  async function handleAuth() {
    if (!email || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e: any) {
      // Log full error details for debugging
      console.error('[Auth] Error:', {
        message: e?.message,
        status: e?.status,
        name: e?.name,
      });

      // Show user-friendly messages for common error types
      const msg: string = e?.message ?? '';
      if (
        msg.toLowerCase().includes('network request failed') ||
        msg.toLowerCase().includes('failed to fetch') ||
        msg.toLowerCase().includes('network error')
      ) {
        setErrorMsg('Unable to connect. Check your internet connection and try again.');
      } else if (msg.toLowerCase().includes('invalid login credentials')) {
        setErrorMsg('Incorrect email or password. Please try again.');
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        setErrorMsg('Please confirm your email before signing in.');
      } else if (msg.toLowerCase().includes('user already registered')) {
        setErrorMsg('An account with this email already exists. Try signing in.');
      } else {
        setErrorMsg(msg || 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  const S = getStyles(isDark, emailFocused, passwordFocused);

  return (
    <View style={S.root}>
      {/* Deep background gradient */}
      <LinearGradient
        colors={isDark ? ['#050505', '#0e0e0e', '#050505'] : ['#fcf9f8', '#ffffff', '#fcf9f8']}
        style={StyleSheet.absoluteFill}
        locations={[0, 0.5, 1]}
      />

      {/* Atmospheric orbs */}
      <Orb
        style={S.orb1}
        colors={isDark ? ['#FFE13555', '#FFE13500'] : ['#D4B80044', '#D4B80000']}
        delay={0}
      />
      <Orb
        style={S.orb2}
        colors={isDark ? ['#D4B80044', '#D4B80000'] : ['#FFE13544', '#FFE13500']}
        delay={1100}
      />
      <Orb
        style={S.orb3}
        colors={isDark ? ['#B3970044', '#B3970000'] : ['#A6880022', '#A6880000']}
        delay={700}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Animated.View style={[S.content, { opacity: fadeIn, transform: [{ translateY: slideUp }] }]}>

          {/* ── HEADER ── */}
          <View style={S.header}>
            <View style={S.iconWrap}>
              <PulseRing isDark={isDark} />
              <LinearGradient
                colors={isDark ? ['rgba(255, 225, 53, 0.1)', 'rgba(255, 225, 53, 0.05)'] : ['rgba(212, 184, 0, 0.1)', 'rgba(212, 184, 0, 0.05)']}
                style={S.iconGradient}
              >
                <Ionicons name="flash" size={26} color={isDark ? '#FFE135' : '#D4B800'} />
              </LinearGradient>
            </View>

            <Text style={S.appName}>Synapse</Text>

            {/* AI badge */}
            <LinearGradient
              colors={isDark ? ['rgba(255, 225, 53, 0.15)', 'rgba(255, 225, 53, 0.05)'] : ['rgba(212, 184, 0, 0.15)', 'rgba(212, 184, 0, 0.05)']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={S.badge}
            >
              <View style={S.badgeDot} />
              <Text style={S.badgeText}>AI-Powered Habit Intelligence</Text>
            </LinearGradient>

            <Text style={S.subtitle}>
              {isSignUp ? 'Begin your streak today' : 'Welcome back, let\'s build'}
            </Text>
          </View>

          {/* ── FORM ── */}
          <View style={S.form}>
            {!!errorMsg && (
              <View style={S.errorBox}>
                <Ionicons name="alert-circle" size={15} color="#ef4444" />
                <Text style={S.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* Email field */}
            <View style={[S.inputWrap, emailFocused && S.inputWrapFocused]}>
              {(emailFocused || !!email) && (
                <LinearGradient
                  colors={isDark ? ['rgba(255, 225, 53, 0.08)', 'rgba(255, 225, 53, 0.02)'] : ['rgba(212, 184, 0, 0.08)', 'rgba(212, 184, 0, 0.02)']}
                  style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
                />
              )}
              <Ionicons
                name="mail-outline"
                size={17}
                color={emailFocused ? (isDark ? '#FFE135' : '#D4B800') : (isDark ? '#999999' : '#666666')}
                style={{ marginRight: 12 }}
              />
              <TextInput
                style={S.input}
                placeholder="Email address"
                placeholderTextColor={isDark ? '#666666' : '#999999'}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
              />
            </View>

            {/* Password field */}
            <View style={[S.inputWrap, passwordFocused && S.inputWrapFocused]}>
              {(passwordFocused || !!password) && (
                <LinearGradient
                  colors={isDark ? ['rgba(255, 225, 53, 0.08)', 'rgba(255, 225, 53, 0.02)'] : ['rgba(212, 184, 0, 0.08)', 'rgba(212, 184, 0, 0.02)']}
                  style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
                />
              )}
              <Ionicons
                name="lock-closed-outline"
                size={17}
                color={passwordFocused ? (isDark ? '#FFE135' : '#D4B800') : (isDark ? '#999999' : '#666666')}
                style={{ marginRight: 12 }}
              />
              <TextInput
                style={[S.input, { flex: 1 }]}
                placeholder="Password"
                placeholderTextColor={isDark ? '#666666' : '#999999'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                editable={!loading}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={17}
                  color={isDark ? '#999999' : '#666666'}
                />
              </TouchableOpacity>
            </View>

            {/* Primary CTA */}
            <TouchableOpacity onPress={handleAuth} disabled={loading} activeOpacity={0.85} style={S.btnOuter}>
              <LinearGradient
                colors={isDark ? ['#FFE135', '#E6C925'] : ['#D4B800', '#B39700']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={S.btnGradient}
              >
                {loading ? (
                  <ActivityIndicator color={isDark ? '#000000' : '#ffffff'} />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={S.btnText}>{isSignUp ? 'Create Account' : 'Continue'}</Text>
                    <Ionicons name="arrow-forward" size={17} color={isDark ? "rgba(0,0,0,0.65)" : "rgba(255,255,255,0.65)"} />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* ── FOOTER ── */}
          <TouchableOpacity
            onPress={() => { setIsSignUp(!isSignUp); setErrorMsg(''); }}
            disabled={loading}
            style={S.footer}
          >
            <Text style={S.footerText}>
              {isSignUp ? 'Already have an account?  ' : "Don't have an account?  "}
              <Text style={S.footerAction}>{isSignUp ? 'Sign In' : 'Sign Up'}</Text>
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const getStyles = (isDark: boolean, emailFocused: boolean, passwordFocused: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: isDark ? '#0e0e0e' : '#fcf9f8',
    },
    orb1: {
      position: 'absolute',
      width: 380,
      height: 380,
      borderRadius: 190,
      top: -100,
      left: -120,
    },
    orb2: {
      position: 'absolute',
      width: 280,
      height: 280,
      borderRadius: 140,
      bottom: 40,
      right: -90,
    },
    orb3: {
      position: 'absolute',
      width: 200,
      height: 200,
      borderRadius: 100,
      top: '42%',
      left: '50%',
    },
    content: {
      flex: 1,
      paddingHorizontal: 28,
      paddingVertical: 20,
      justifyContent: 'center',
    },
    // Header
    header: {
      alignItems: 'center',
      marginBottom: 44,
    },
    iconWrap: {
      width: 72,
      height: 72,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 22,
    },
    iconGradient: {
      width: 64,
      height: 64,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 225, 53, 0.2)' : 'rgba(212, 184, 0, 0.2)',
    },
    appName: {
      fontSize: 40,
      fontWeight: '800',
      letterSpacing: -1.8,
      color: isDark ? '#ffffff' : '#111111',
      marginBottom: 14,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 13,
      paddingVertical: 6,
      borderRadius: 100,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 225, 53, 0.2)' : 'rgba(212, 184, 0, 0.2)',
      marginBottom: 14,
      gap: 6,
    },
    badgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: isDark ? '#FFE135' : '#D4B800',
    },
    badgeText: {
      fontSize: 11,
      color: isDark ? '#FFE135' : '#D4B800',
      fontWeight: '600',
      letterSpacing: 0.3,
    },
    subtitle: {
      fontSize: 15,
      color: isDark ? '#adaaaa' : '#666666',
      letterSpacing: 0.1,
    },
    // Form
    form: {
      gap: 13,
    },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#1a1a1a' : '#ffffff',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
      paddingHorizontal: 16,
      height: 58,
      overflow: 'hidden',
    },
    inputWrapFocused: {
      borderColor: isDark ? 'rgba(255, 225, 53, 0.3)' : 'rgba(212, 184, 0, 0.3)',
      shadowColor: isDark ? '#FFE135' : '#D4B800',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: isDark ? 0.3 : 0.18,
      shadowRadius: 10,
      elevation: 5,
    },
    input: {
      flex: 1,
      color: isDark ? '#ffffff' : '#111111',
      fontSize: 15.5,
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(239, 68, 68, 0.1)',
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.2)',
      gap: 8,
    },
    errorText: {
      color: '#ef4444',
      fontSize: 13,
      flex: 1,
    },
    btnOuter: {
      borderRadius: 16,
      overflow: 'hidden',
      marginTop: 5,
      shadowColor: isDark ? '#FFE135' : '#D4B800',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.2 : 0.2,
      shadowRadius: 18,
      elevation: 10,
    },
    btnGradient: {
      height: 58,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnText: {
      color: isDark ? '#000000' : '#ffffff',
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: 0.3,
    },
    footer: {
      marginTop: 34,
      alignItems: 'center',
    },
    footerText: {
      color: isDark ? '#adaaaa' : '#666666',
      fontSize: 14,
    },
    footerAction: {
      color: isDark ? '#ffffff' : '#111111',
      fontWeight: '700',
    },
  });