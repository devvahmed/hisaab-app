import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';

const SAMPLE_SENTENCE = 'Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein';

type SpeechRecLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function VoiceRecordingScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [micMode, setMicMode] = useState<'listening' | 'fallback' | 'ready'>('listening');
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const streamRef = useRef<{ getTracks: () => Array<{ stop: () => void }> } | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    let cancelled = false;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    const startWebMic = async () => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (cancelled) {
            stream.getTracks().forEach((tr) => tr.stop());
            return;
          }
          streamRef.current = stream;
        } catch {
          if (!cancelled) setMicMode('fallback');
          return;
        }
      }

      if (!SpeechRec) {
        if (!cancelled) setMicMode('fallback');
        return;
      }

      try {
        const rec = new SpeechRec();
        rec.lang = 'ur-PK';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (event) => {
          if (!event.results) return;
          let text = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const alt = event.results[i]?.[0]?.transcript;
            if (alt) text += (text ? ' ' : '') + alt;
          }
          if (text.trim()) {
            setTranscript(text.trim());
            setMicMode('ready');
          }
        };
        rec.onerror = () => {
          if (!cancelled) setMicMode((prev) => (prev === 'ready' ? 'ready' : 'fallback'));
        };
        rec.onend = () => {
          if (!cancelled) setMicMode((prev) => (prev === 'listening' ? 'fallback' : prev));
        };
        recognitionRef.current = rec;
        rec.start();
      } catch {
        if (!cancelled) setMicMode('fallback');
      }
    };

    startWebMic();

    return () => {
      cancelled = true;
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        streamRef.current?.getTracks().forEach((tr) => tr.stop());
      } catch {}
    };
  }, []);

  const handleSampleFill = () => {
    setTranscript(SAMPLE_SENTENCE);
    setMicMode('ready');
  };

  const handleDone = () => {
    try {
      recognitionRef.current?.stop();
    } catch {}
    try {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {}

    const activeSentence = transcript.trim() || SAMPLE_SENTENCE;
    router.push({
      pathname: '/confirm-entry',
      params: { transcript: activeSentence },
    } as never);
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remaining = sec % 60;
    return `${mins}:${remaining < 10 ? '0' : ''}${remaining}`;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Header with Timer */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel and close"
          style={({ pressed }) => [
            styles.closeBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={22} color={Colors.text} />
        </Pressable>

        <View style={styles.timerPill}>
          <View style={styles.redDot} />
          <Text style={styles.timerText}>{formatTimer(seconds)}</Text>
          <Text style={styles.secondsLabel}>{t.secondsLabel}</Text>
        </View>

        <View style={styles.headerPlaceholder} />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.headingCol}>
          <Text style={styles.headingMain}>
            {micMode === 'fallback' ? 'Bol kar likhein' : t.voiceRecordingHeading}
          </Text>
          <Text style={styles.headingSub}>
            {micMode === 'fallback'
              ? 'Mic dastyab nahi — neechay button daba kar sample bhar lein'
              : t.voiceRecordingSubtitle}
          </Text>
        </View>

        {/* Concentric Voice Waves & 96px Mic */}
        <View style={styles.micSection}>
          <View style={styles.rippleOuter} />
          <View style={styles.rippleMiddle} />
          <View style={styles.rippleInner} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bol kar likhein"
            style={({ pressed }) => [styles.activeMicBtn, pressed && styles.btnPressed]}
            onPress={handleSampleFill}
          >
            <Ionicons name="mic" size={44} color={Colors.white} />
          </Pressable>
        </View>

        {/* Audio Waveform Simulator */}
        <View style={styles.waveformRow}>
          {[12, 28, 42, 20, 36, 44, 24, 38, 30, 16, 12].map((height, idx) => (
            <View
              key={idx}
              style={[
                styles.waveformBar,
                {
                  height,
                  backgroundColor:
                    idx % 3 === 0
                      ? '#34D399'
                      : idx % 2 === 0
                      ? Colors.primary
                      : '#A7F3D0',
                },
              ]}
            />
          ))}
        </View>

        {/* Live Transcript / Fallback Mock Trigger */}
        <View style={styles.detectedPill}>
          <Ionicons name="pulse" size={16} color={Colors.primary} />
          <Text style={styles.detectedText}>
            {transcript ? 'Awaaz darj ho gayi' : t.audioDetectedPill}
          </Text>
        </View>

        <View style={styles.promptBox}>
          <View style={styles.promptHeader}>
            <Ionicons name="bulb-outline" size={18} color={Colors.primary} />
            <Text style={styles.promptTitle}>
              {transcript ? 'Likha gaya jumla:' : t.examplePromptHeading}
            </Text>
          </View>
          <View style={styles.quoteCard}>
            <Text style={styles.quoteText}>
              {transcript || t.examplePromptText}
            </Text>
          </View>
          <View style={styles.smartBadge}>
            <Ionicons name="sparkles" size={14} color={Colors.primary} />
            <Text style={styles.smartText}>{t.smartEntryDescription}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bol kar likhein"
            style={({ pressed }) => [styles.sampleFillBtn, pressed && styles.btnPressed]}
            onPress={handleSampleFill}
          >
            <Ionicons name="mic-outline" size={18} color={Colors.primary} />
            <Text style={styles.sampleFillText} numberOfLines={1}>
              Bol kar likhein
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Bottom Actions */}
      <View style={styles.bottomActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.doneBtnLabel}
          style={({ pressed }) => [
            styles.doneBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={handleDone}
        >
          <Ionicons name="checkmark-circle" size={22} color={Colors.white} />
          <Text style={styles.doneBtnText} numberOfLines={1}>
            {t.doneBtnLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.cancelBtnLabel}
          style={({ pressed }) => [
            styles.cancelBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.cancelBtnText} numberOfLines={1}>
            {t.cancelBtnLabel}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  topBar: {
    height: 60,
    paddingHorizontal: Layout.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closeBtn: {
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  redDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.alertRed,
  },
  timerText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  secondsLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  headerPlaceholder: {
    width: Layout.minLinkTarget,
  },
  content: {
    flex: 1,
    paddingHorizontal: Layout.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  headingCol: {
    alignItems: 'center',
    gap: 4,
  },
  headingMain: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  headingSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  micSection: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  rippleOuter: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: '#D1FAE5',
    opacity: 0.35,
  },
  rippleMiddle: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: '#A7F3D0',
    opacity: 0.5,
  },
  rippleInner: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: '#6EE7B7',
    opacity: 0.4,
  },
  activeMicBtn: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 8,
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
  },
  waveformBar: {
    width: 5,
    borderRadius: 3,
  },
  detectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Layout.borderRadius.full,
  },
  detectedText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  promptBox: {
    width: '100%',
    backgroundColor: Colors.cardBackground,
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  promptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  promptTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  quoteCard: {
    backgroundColor: Colors.white,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  quoteText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: Colors.text,
    lineHeight: 18,
  },
  smartBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smartText: {
    fontSize: 11,
    color: Colors.textSecondary,
    flex: 1,
  },
  sampleFillBtn: {
    marginTop: 4,
    minHeight: Layout.minLinkTarget,
    backgroundColor: Colors.primaryFixed,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  sampleFillText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  bottomActions: {
    padding: Layout.spacing.md,
    gap: 8,
  },
  doneBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  doneBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  cancelBtn: {
    minHeight: Layout.minLinkTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});
