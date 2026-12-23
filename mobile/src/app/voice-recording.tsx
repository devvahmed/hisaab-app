import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { CustomerStorage } from '@/services/customerStorage';
import { getTodayIso } from '@/services/ledgerEntryStorage';
import { parseVoiceWithBackend } from '@/services/voiceParser';

const SAMPLE_SENTENCE = 'Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein';
const MAX_RECORD_SECONDS = 30; // FR-14 / US-05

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
  const [submitting, setSubmitting] = useState(false);

  // Native audio recorder (16kHz mono m4a)
  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 32000,
  });

  // Web refs
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const webChunksRef = useRef<Blob[]>([]);
  const doneTriggeredRef = useRef(false);

  const stopAllCapture = useCallback(async (): Promise<{
    audioUri?: string | null;
    audioBlob?: Blob | null;
  }> => {
    try {
      recognitionRef.current?.stop();
    } catch {}

    let audioBlob: Blob | null = null;
    if (Platform.OS === 'web' && mediaRecorderRef.current) {
      const mr = mediaRecorderRef.current;
      if (mr.state !== 'inactive') {
        audioBlob = await new Promise<Blob | null>((resolve) => {
          mr.onstop = () => {
            const chunks = webChunksRef.current;
            resolve(chunks.length > 0 ? new Blob(chunks, { type: mr.mimeType || 'audio/webm' }) : null);
          };
          try {
            mr.stop();
          } catch {
            resolve(null);
          }
        });
      } else if (webChunksRef.current.length > 0) {
        audioBlob = new Blob(webChunksRef.current, { type: mr.mimeType || 'audio/webm' });
      }
    }

    try {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {}

    let audioUri: string | null = null;
    if (Platform.OS !== 'web') {
      try {
        if (audioRecorder.isRecording) {
          await audioRecorder.stop();
        }
        audioUri = audioRecorder.uri ?? null;
      } catch {}
    }

    return { audioUri, audioBlob };
  }, [audioRecorder]);

  const handleDone = useCallback(async () => {
    if (doneTriggeredRef.current || submitting) return;
    doneTriggeredRef.current = true;
    setSubmitting(true);

    try {
      const { audioUri, audioBlob } = await stopAllCapture();
      const customers = await CustomerStorage.getAll();
      const activeSentence = transcript.trim();

      const backendParsed = await parseVoiceWithBackend({
        audioUri,
        audioBlob,
        filename: Platform.OS === 'web' ? 'voice.webm' : 'voice.m4a',
        transcript: activeSentence || undefined,
        customers,
        currentDate: getTodayIso(),
      });

      const finalTranscript =
        backendParsed?.transcript?.trim() || activeSentence || SAMPLE_SENTENCE;

      router.replace({
        pathname: '/confirm-entry',
        params: {
          transcript: finalTranscript,
          ...(backendParsed ? { parsedJson: JSON.stringify(backendParsed) } : {}),
        },
      } as never);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, stopAllCapture, transcript, router]);

  // 30-second max timer (FR-14 / US-05)
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => {
        if (prev + 1 >= MAX_RECORD_SECONDS) {
          clearInterval(timer);
          void handleDone();
          return MAX_RECORD_SECONDS;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [handleDone]);

  // Start native or web mic capture on mount
  useEffect(() => {
    let cancelled = false;

    if (Platform.OS !== 'web') {
      (async () => {
        try {
          const perm = await AudioModule.requestRecordingPermissionsAsync();
          if (cancelled || !perm.granted) {
            if (!cancelled) setMicMode('fallback');
            return;
          }
          await setAudioModeAsync({
            allowsRecording: true,
            playsInSilentMode: true,
          });
          await audioRecorder.prepareToRecordAsync();
          if (!cancelled) {
            audioRecorder.record();
            setMicMode('listening');
          }
        } catch {
          if (!cancelled) setMicMode('fallback');
        }
      })();

      return () => {
        cancelled = true;
        try {
          if (audioRecorder.isRecording) {
            void audioRecorder.stop();
          }
        } catch {}
      };
    }

    if (typeof window === 'undefined') return;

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

          if (typeof MediaRecorder !== 'undefined') {
            try {
              const mr = new MediaRecorder(stream);
              webChunksRef.current = [];
              mr.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) {
                  webChunksRef.current.push(ev.data);
                }
              };
              mr.start(250);
              mediaRecorderRef.current = mr;
            } catch {}
          }
        } catch {
          if (!cancelled) setMicMode('fallback');
          return;
        }
      }

      if (!SpeechRec) {
        if (!cancelled && !mediaRecorderRef.current) setMicMode('fallback');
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

    void startWebMic();

    return () => {
      cancelled = true;
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {}
      try {
        streamRef.current?.getTracks().forEach((tr) => tr.stop());
      } catch {}
    };
  }, [audioRecorder]);

  const handleSampleFill = () => {
    setTranscript(SAMPLE_SENTENCE);
    setMicMode('ready');
  };

  const handleCancel = async () => {
    await stopAllCapture();
    router.back();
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
          accessibilityLabel={t.commonClose}
          style={({ pressed }) => [
            styles.closeBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={handleCancel}
          disabled={submitting}
        >
          <Ionicons name="close" size={22} color={Colors.text} />
        </Pressable>

        <View style={styles.timerPill}>
          <View style={styles.redDot} />
          <Text style={styles.timerText}>
            {formatTimer(seconds)} / 0:{MAX_RECORD_SECONDS}
          </Text>
          <Text style={styles.secondsLabel}>{t.secondsLabel}</Text>
        </View>

        <View style={styles.headerPlaceholder} />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.headingCol}>
          <Text style={styles.headingMain}>
            {submitting
              ? t.confirmUnderstanding
              : micMode === 'fallback'
              ? t.addCustSpeakTitle
              : t.voiceRecordingHeading}
          </Text>
          <Text style={styles.headingSub}>
            {micMode === 'fallback'
              ? t.voiceMicUnavailableSub
              : t.voiceRecordingSubtitle}
          </Text>
        </View>

        {/* Concentric Voice Waves & Mic */}
        <View style={styles.micSection}>
          <View style={styles.rippleOuter} />
          <View style={styles.rippleMiddle} />
          <View style={styles.rippleInner} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.addCustSpeakTitle}
            style={({ pressed }) => [styles.activeMicBtn, pressed && styles.btnPressed]}
            onPress={handleSampleFill}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="large" color={Colors.white} />
            ) : (
              <Ionicons name="mic" size={44} color={Colors.white} />
            )}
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
            {transcript ? t.voiceRecordedPill : t.audioDetectedPill}
          </Text>
        </View>

        <View style={styles.promptBox}>
          <View style={styles.promptHeader}>
            <Ionicons name="bulb-outline" size={18} color={Colors.primary} />
            <Text style={styles.promptTitle}>
              {transcript ? t.voiceSpokenSentenceLabel : t.examplePromptHeading}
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
            accessibilityLabel={t.addCustSpeakTitle}
            style={({ pressed }) => [styles.sampleFillBtn, pressed && styles.btnPressed]}
            onPress={handleSampleFill}
            disabled={submitting}
          >
            <Ionicons name="mic-outline" size={18} color={Colors.primary} />
            <Text style={styles.sampleFillText} numberOfLines={1}>
              {t.addCustSpeakTitle}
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
            submitting && styles.disabledBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={handleDone}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="checkmark-circle" size={22} color={Colors.white} />
          )}
          <Text style={styles.doneBtnText} numberOfLines={1}>
            {submitting ? t.confirmUnderstanding : t.doneBtnLabel}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.cancelBtnLabel}
          style={({ pressed }) => [
            styles.cancelBtn,
            pressed && styles.btnPressed,
          ]}
          onPress={handleCancel}
          disabled={submitting}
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
  disabledBtn: {
    opacity: 0.65,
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
