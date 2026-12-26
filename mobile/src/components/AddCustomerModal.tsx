/**
 * AddCustomerModal.tsx — Multi-step "Naya Grahak" bottom sheet.
 *
 * Step 1  -> Voice box ("Bol kar likhein") + "Grahak ka naam" + "Mobile number"
 * Step 2  -> "Kaisa hisab hai?" ("Cash" | "Kistein")
 * Step 3a -> Cash: "Raqam" + optional "Kis cheez ke paise" -> 1 udhaar entry
 * Step 3b -> Kistein: "Kul raqam", "Advance", "Kitni kistein", "Pehli kist ki tareekh" -> createPlan
 *
 * After save: updates caller, resets state, closes sheet (never reopens).
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/utils/platformAlert';
import {
  CustomerStorage,
  Customer,
  normalizePkPhone,
  formatPkPhoneDisplay,
} from '@/services/customerStorage';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from '@/services/ledgerEntryStorage';
import { parseVoiceWithBackend } from '@/services/voiceParser';
import type { ParsedEntry } from '@/services/voiceParser';
import {
  addMonthsClamped,
  createCreditSale,
  createPlan,
  generateScheduleDates,
  paisaToRupees,
  parseIsoDate,
  rupeesToPaisa,
  splitInstallmentAmounts,
} from '@/ledger-engine';
import type { PlanFrequency } from '@/ledger-engine';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customer: Customer) => void;
}

type Step = 1 | 2 | '3a' | '3b';

export function AddCustomerModal({ visible, onClose, onCustomerAdded }: Props) {
  const { t } = useLanguage();
  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceSummary, setVoiceSummary] = useState<string | null>(null);
  const [detectedMode, setDetectedMode] = useState<'cash' | 'kistein' | null>(null);

  // Step 3a (Cash)
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [cashAmtError, setCashAmtError] = useState<string | null>(null);

  // Step 3b (Kistein)
  const [kulRaqam, setKulRaqam] = useState('');
  const [advance, setAdvance] = useState('');
  const [kitniKistein, setKitniKistein] = useState('');
  const [frequency, setFrequency] = useState<PlanFrequency>('monthly');
  const [customDay, setCustomDay] = useState('');
  const [firstDue, setFirstDue] = useState(() => addMonthsClamped(getTodayIso(), 1));
  const [kistErrors, setKistErrors] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webRecRef = useRef<{ stop: () => void } | null>(null);
  const webMediaRecRef = useRef<MediaRecorder | null>(null);
  const webChunksRef = useRef<Blob[]>([]);
  const webStreamRef = useRef<MediaStream | null>(null);
  const spokenBufferRef = useRef('');

  const stopVoiceCapture = () => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    try {
      webRecRef.current?.stop();
    } catch {}
    webRecRef.current = null;
    try {
      if (webMediaRecRef.current && webMediaRecRef.current.state !== 'inactive') {
        webMediaRecRef.current.stop();
      }
    } catch {}
    webMediaRecRef.current = null;
    try {
      webStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {}
    webStreamRef.current = null;
  };

  const reset = () => {
    stopVoiceCapture();
    setIsVoiceListening(false);
    setVoiceSummary(null);
    setDetectedMode(null);
    setStep(1);
    setName('');
    setPhone('');
    setCustomerNotes('');
    setNameError(null);
    setPhoneError(null);
    setCashAmount('');
    setCashNote('');
    setCashAmtError(null);
    setKulRaqam('');
    setAdvance('');
    setKitniKistein('');
    setFrequency('monthly');
    setCustomDay('');
    setFirstDue(addMonthsClamped(getTodayIso(), 1));
    setKistErrors({});
    setLoading(false);
  };

  useEffect(() => {
    if (visible) {
      reset();
    }
    return () => {
      if (voiceTimerRef.current) {
        clearTimeout(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
    };
  }, [visible]);

  const handleClose = () => {
    reset();
    onClose();
  };

  const toAsciiDigits = (input: string) =>
    input
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

  const applySpokenFields = (spoken: string, parsed?: ParsedEntry | null) => {
    const cleaned = spoken.trim();
    const ascii = toAsciiDigits(cleaned);
    const digitsOnly = ascii.replace(/[\s\-()]/g, '');
    const filledParts: string[] = [];

    // 1. Extract Pakistani mobile number if spoken
    const phoneMatch = digitsOnly.match(/(?:\+?92|0)?3\d{9}/);
    if (phoneMatch) {
      const formatted = formatPkPhoneDisplay(phoneMatch[0]);
      setPhone(formatted);
      setPhoneError(null);
      filledParts.push(`Phone: ${formatted}`);
    }

    // 2. Customer name
    const parsedName = parsed?.customer_name?.value?.trim();
    if (parsedName) {
      setName(parsedName);
      setNameError(null);
      filledParts.push(`Naam: ${parsedName}`);
    } else if (cleaned) {
      // Only fallback to transcript text if it's short and not a full ledger sentence
      const namePart = ascii
        .replace(/(?:\+?92|0)?3[\d\s\-]{9,13}/, '')
        .split(/\b(?:ko|se|ne|ka|ki|ke|hazar|lakh|kist|advance|rupay|rs)\b/i)[0]
        .trim();
      if (namePart && namePart.split(/\s+/).length <= 3) {
        setName(namePart);
        setNameError(null);
        filledParts.push(`Naam: ${namePart}`);
      }
    }

    // 3. Auto-fill Cash & Kistein fields from Gemini ParsedEntry
    if (parsed) {
      if (parsed.total_amount?.value && parsed.total_amount.value > 0) {
        const amtStr = String(Math.round(parsed.total_amount.value));
        setCashAmount(amtStr);
        setKulRaqam(amtStr);
        setCashAmtError(null);
        filledParts.push(`Rs ${Number(amtStr).toLocaleString('en-US')}`);
      }
      if (parsed.advance_amount?.value !== null && parsed.advance_amount?.value !== undefined && parsed.advance_amount.value >= 0) {
        setAdvance(String(Math.round(parsed.advance_amount.value)));
        if (parsed.advance_amount.value > 0) {
          filledParts.push(`Adv: Rs ${Math.round(parsed.advance_amount.value).toLocaleString('en-US')}`);
        }
      }
      if (parsed.installment_count?.value && parsed.installment_count.value >= 1) {
        setKitniKistein(String(parsed.installment_count.value));
        filledParts.push(`${parsed.installment_count.value} kistein`);
      }
      if (parsed.frequency?.value) {
        setFrequency(parsed.frequency.value);
      }
      if (parsed.first_due_date?.value && /^\d{4}-\d{2}-\d{2}$/.test(parsed.first_due_date.value)) {
        setFirstDue(parsed.first_due_date.value);
      }
      if (parsed.item_note?.value?.trim()) {
        setCashNote(parsed.item_note.value.trim());
        setCustomerNotes((prev) => prev || parsed.item_note.value!.trim());
      }
    }

    // 4. Detect mode (cash vs kistein) so Step 2 is skipped when clearly spoken
    const hasKistWord = /(kist|kiston|kistein|qist|installment|قسط)/i.test(cleaned);
    const hasCashWord = /\b(cash|naqad|udhaar|udhar)\b|نقد|ادھار/i.test(cleaned);
    if (
      parsed?.intent === 'installment_plan' ||
      (parsed?.installment_count?.value && parsed.installment_count.value >= 1) ||
      hasKistWord
    ) {
      setDetectedMode('kistein');
      filledParts.push('Kistein');
    } else if (parsed?.intent === 'credit_sale' || hasCashWord) {
      setDetectedMode('cash');
      filledParts.push('Cash');
    } else {
      setDetectedMode(null);
    }

    if (filledParts.length > 0) {
      setVoiceSummary(`Fill ho gaya: ${filledParts.join(' • ')}`);
      return true;
    }
    return false;
  };

  const finishWebVoice = async () => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    try {
      webRecRef.current?.stop();
    } catch {}
    webRecRef.current = null;

    let audioBlob: Blob | null = null;
    const mr = webMediaRecRef.current;
    if (mr) {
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
    webMediaRecRef.current = null;

    try {
      webStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {}
    webStreamRef.current = null;

    const liveTranscript = spokenBufferRef.current.trim();
    let applied = false;

    if (audioBlob || liveTranscript) {
      const parsed = await parseVoiceWithBackend({
        audioBlob,
        filename: 'customer.webm',
        transcript: liveTranscript || undefined,
        customers: [],
        currentDate: getTodayIso(),
      });
      if (parsed) {
        applied = applySpokenFields(parsed.transcript || liveTranscript, parsed);
      } else if (liveTranscript) {
        applied = applySpokenFields(liveTranscript);
      }
    }

    setIsVoiceListening(false);
    if (!applied) {
      setNameError('Awaaz sahi samajh nahi aayi — naam likh dein ya dobara bolein');
    }
  };

  const handleVoice = async () => {
    // Tapping again while listening finishes and transcribes the recording
    if (isVoiceListening) {
      await finishWebVoice();
      return;
    }

    setNameError(null);
    setPhoneError(null);
    spokenBufferRef.current = '';
    setIsVoiceListening(true);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          webStreamRef.current = stream;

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
              webMediaRecRef.current = mr;
            } catch {}
          }
        } catch {
          stopVoiceCapture();
          setIsVoiceListening(false);
          setPhoneError('Mic access nahi mila — permission check karein');
          return;
        }
      }

      const w = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          continuous: boolean;
          onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
        };
      };
      const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'ur-PK';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev) => {
            if (!ev.results) return;
            let text = '';
            for (let i = 0; i < ev.results.length; i += 1) {
              const alt = ev.results[i]?.[0]?.transcript;
              if (alt) text += (text ? ' ' : '') + alt;
            }
            if (text.trim()) {
              spokenBufferRef.current = text.trim();
            }
          };
          // Do NOT abort MediaRecorder if SpeechRecognition ends/errors early
          rec.onerror = () => {};
          rec.onend = () => {};
          webRecRef.current = rec;
          rec.start();
        } catch {}
      }

      // Auto-stop after 10 seconds if user doesn't tap again
      voiceTimerRef.current = setTimeout(() => {
        void finishWebVoice();
      }, 10000);
      return;
    }

    voiceTimerRef.current = setTimeout(() => {
      setIsVoiceListening(false);
      setVoiceSummary('Phone par bol kar likhne ke liye Home ka mic button use karein ya yahan type karein.');
    }, 600);
  };

  const handlePhoneBlur = () => {
    if (!phone.trim()) return;
    if (normalizePkPhone(phone)) {
      setPhone(formatPkPhoneDisplay(phone));
    }
  };

  const goStep2 = async () => {
    let hasError = false;
    if (!name.trim()) {
      setNameError('Grahak ka naam likhein');
      hasError = true;
    }

    const canonical = normalizePkPhone(phone);
    if (!canonical) {
      setPhoneError('Number theek nahi, dobara likhein');
      hasError = true;
    }

    if (hasError || !canonical) return;

    const existing = await CustomerStorage.getAll();
    const dup = existing.find((c) => {
      const n = normalizePkPhone(c.phone);
      return n ? n === canonical : c.phone === canonical;
    });
    if (dup) {
      setPhoneError('Yeh number pehle se mojood hai');
      return;
    }

    const nextStep: Step =
      detectedMode === 'kistein' ? '3b' : detectedMode === 'cash' ? '3a' : 2;

    // Warn (but still allow) if another customer already has the same name
    const cleanName = name.trim();
    const sameName = existing.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase(),
    );
    if (sameName) {
      const title = 'Yeh naam pehle se mojood hai';
      const msg = `"${cleanName}" naam ka grahak pehle se add hai.\n\nBehtar hai ke same naam na rakhein aur aage koi choti nishani likh dein (jaise: ${cleanName} 2, ${cleanName} Mobile, ya ilaqe ka naam) taake baad mein confusion na ho.\n\nKya aap phir bhi isi naam se add karna chahte hain?`;
      if (Platform.OS === 'web') {
        const proceed = typeof window !== 'undefined' ? window.confirm(`${title}\n\n${msg}`) : true;
        if (proceed) setStep(nextStep);
      } else {
        Alert.alert(title, msg, [
          { text: 'Naam badlein', style: 'cancel' },
          { text: 'Phir bhi add karein', onPress: () => setStep(nextStep) },
        ]);
      }
      return;
    }

    setStep(nextStep);
  };

  const saveCash = async () => {
    if (loading) return;
    const rawDigits = cashAmount.replace(/[^0-9]/g, '');
    let amtPaisa = 0;
    try {
      amtPaisa = rawDigits ? rupeesToPaisa(rawDigits) : 0;
    } catch {
      setCashAmtError('Sahih raqam likhein');
      return;
    }

    if (amtPaisa <= 0) {
      setCashAmtError('Raqam likhein');
      return;
    }

    setLoading(true);
    try {
      const today = getTodayIso();
      const custId = generateId('cust');
      const res = await CustomerStorage.addCustomer({
        id: custId,
        name: name.trim(),
        phone,
        mode: 'cash',
        notes: customerNotes.trim() || undefined,
        createdAt: today,
      });

      if (!res.success || !res.customer) {
        if (res.errorField === 'phone') {
          setPhoneError(res.error || 'Number theek nahi, dobara likhein');
          setStep(1);
        } else {
          showAlert('Masla', res.error || 'Dobara koshish karein');
        }
        return;
      }

      const entry = createCreditSale({
        id: generateId('sale'),
        customerId: res.customer.id,
        amountPaisa: amtPaisa,
        note: cashNote.trim() || 'Udhaar',
        source: 'manual',
        createdAt: today,
      });
      await LedgerEntryStorage.addEntry(entry);

      onCustomerAdded(res.customer);
      reset();
      onClose();
    } catch {
      showAlert('Masla', 'Grahak mehfooz nahi hua, dobara koshish karein.');
    } finally {
      setLoading(false);
    }
  };

  const saveKistein = async () => {
    if (loading) return;
    const errs: Record<string, string> = {};

    let totalPaisa = 0;
    let advancePaisa = 0;
    try {
      totalPaisa = kulRaqam ? rupeesToPaisa(kulRaqam) : 0;
    } catch {
      errs.kulRaqam = 'Sahih kul raqam likhein';
    }
    try {
      advancePaisa = advance ? rupeesToPaisa(advance) : 0;
    } catch {
      errs.advance = 'Sahih advance likhein';
    }

    const count = parseInt(kitniKistein || '0', 10);
    const dueDateRaw = firstDue.trim();
    const customDayNum = frequency === 'custom' ? parseInt(customDay || '0', 10) : null;

    if (!errs.kulRaqam && totalPaisa <= 0) {
      errs.kulRaqam = 'Kul raqam likhein';
    }
    if (!errs.advance && advancePaisa < 0) {
      errs.advance = 'Advance 0 ya zyada likhein';
    }
    if (!errs.advance && totalPaisa > 0 && advancePaisa >= totalPaisa) {
      errs.advance = 'Advance kul raqam se kam honi chahiye';
    }
    if (!Number.isSafeInteger(count) || count < 1 || count > 120) {
      errs.count = count > 120 ? '120 se kam kistein likhein' : 'Kitni kistein likhein';
    }
    if (
      frequency === 'custom' &&
      (!Number.isSafeInteger(customDayNum) || (customDayNum as number) < 1 || (customDayNum as number) > 28)
    ) {
      errs.customDay = '1 se 28 ke darmiyan tareekh likhein';
    }

    try {
      parseIsoDate(dueDateRaw, 'firstDueDate');
    } catch {
      errs.firstDue = 'Sahih tareekh likhein (YYYY-MM-DD)';
    }

    if (Object.keys(errs).length > 0) {
      setKistErrors(errs);
      return;
    }

    setLoading(true);
    try {
      const today = getTodayIso();
      const custId = generateId('cust');
      const planId = generateId('plan');

      const { plan, installments } = createPlan({
        id: planId,
        customerId: custId,
        totalPaisa,
        advancePaisa,
        count,
        frequency,
        customDay: frequency === 'custom' ? customDayNum : null,
        firstDueDate: dueDateRaw,
        createdAt: today,
        note: 'Kistein',
        source: 'manual',
      });

      const res = await CustomerStorage.addCustomer({
        id: custId,
        name: name.trim(),
        phone,
        mode: 'kistein',
        notes: customerNotes.trim() || undefined,
        plan,
        createdAt: today,
      });

      if (!res.success || !res.customer) {
        if (res.errorField === 'phone') {
          setPhoneError(res.error || 'Number theek nahi, dobara likhein');
          setStep(1);
        } else {
          showAlert('Masla', res.error || 'Dobara koshish karein');
        }
        return;
      }

      await LedgerEntryStorage.savePlan(res.customer.id, plan, [...installments]);

      onCustomerAdded(res.customer);
      reset();
      onClose();
    } catch {
      showAlert('Masla', 'Kistein mehfooz nahi huin, dobara koshish karein.');
    } finally {
      setLoading(false);
    }
  };

  // Optional plain preview for Step 3b (no chips)
  const kistEstimateText = (() => {
    if (step !== '3b') return null;
    try {
      const t = kulRaqam ? rupeesToPaisa(kulRaqam) : 0;
      const a = advance ? rupeesToPaisa(advance) : 0;
      const c = parseInt(kitniKistein || '0', 10);
      if (t > 0 && a >= 0 && a < t && c >= 1 && c <= 120) {
        const parts = splitInstallmentAmounts(t, a, c);
        const dayNum = frequency === 'custom' ? parseInt(customDay || '0', 10) : null;
        if (
          frequency !== 'custom' ||
          (Number.isSafeInteger(dayNum) && (dayNum as number) >= 1 && (dayNum as number) <= 28)
        ) {
          try {
            const dates = generateScheduleDates(firstDue.trim(), c, frequency, dayNum);
            return `Har kist taqreeban ${paisaToRupees(parts[0])} • Pehli kist: ${dates[0]}`;
          } catch {}
        }
        return `Har kist taqreeban ${paisaToRupees(parts[0])}`;
      }
    } catch {}
    return null;
  })();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.sheetTitle}>{t.addCustTitle}</Text>
              <Text style={styles.sheetSub}>
                {step === 1
                  ? t.detailEditCustTitle
                  : step === 2
                  ? t.addCustModeQuestion
                  : step === '3a'
                  ? t.detailCashMode
                  : t.detailKisteinMode}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Step 1: Name + Phone (+ Voice box) */}
          {step === 1 && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.voiceCard}>
                <Text style={styles.voiceCardTitle} numberOfLines={1}>
                  {t.addCustSpeakTitle}
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.speakBtn,
                    isVoiceListening && styles.speakBtnActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleVoice}
                  accessibilityRole="button"
                  accessibilityLabel={t.addCustSpeakTitle}
                >
                  {isVoiceListening ? (
                    <ActivityIndicator size="small" color={Colors.white} />
                  ) : (
                    <Ionicons name="mic" size={24} color={Colors.white} />
                  )}
                  <Text style={styles.speakBtnLabel} numberOfLines={1}>
                    {isVoiceListening ? t.addCustListeningBtn : t.addCustSpeakBtn}
                  </Text>
                </Pressable>
                {voiceSummary ? (
                  <Text style={styles.hintText}>{voiceSummary}</Text>
                ) : (
                  <Text style={styles.hintText}>
                    Example: Ali 03001234567, 20 hazar phone, 5 hazar advance, 5 kistein
                  </Text>
                )}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustNameReq}</Text>
                <View style={[styles.inputBox, nameError ? styles.inputErr : null]}>
                  <Ionicons name="person-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder={t.addCustNamePlaceholder}
                    placeholderTextColor={Colors.textSecondary}
                    value={name}
                    onChangeText={(v) => {
                      setNameError(null);
                      setName(v);
                    }}
                  />
                </View>
                {nameError ? <Text style={styles.errText}>{nameError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustPhoneReq}</Text>
                <View style={[styles.inputBox, phoneError ? styles.inputErr : null]}>
                  <Text style={styles.prefix}>+92</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0300 1234567"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={(v) => {
                      setPhoneError(null);
                      setPhone(v);
                    }}
                    onBlur={handlePhoneBlur}
                    maxLength={18}
                  />
                </View>
                {phoneError ? <Text style={styles.errText}>{phoneError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.commonNoteOpt}</Text>
                <View style={styles.inputBox}>
                  <Ionicons name="document-text-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder={t.commonNotePlaceholder}
                    placeholderTextColor={Colors.textSecondary}
                    value={customerNotes}
                    onChangeText={setCustomerNotes}
                  />
                </View>
              </View>
            </ScrollView>
          )}

          {/* Step 2: Kaisa hisab hai? */}
          {step === 2 && (
            <View style={styles.modeContainer}>
              <Text style={styles.modeQuestion}>{t.addCustModeQuestion}</Text>

              <Pressable
                style={({ pressed }) => [styles.modeBtn, pressed && styles.pressed]}
                onPress={() => setStep('3a')}
                accessibilityRole="button"
                accessibilityLabel={t.custModeCash}
              >
                <View style={styles.modeIconCircle}>
                  <Ionicons name="cash-outline" size={26} color={Colors.primary} />
                </View>
                <View style={styles.modeTextCol}>
                  <Text style={styles.modeBtnTitle} numberOfLines={1}>{t.custModeCash}</Text>
                  <Text style={styles.modeBtnSub} numberOfLines={1}>
                    {t.addCustCashSub}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.modeBtn, pressed && styles.pressed]}
                onPress={() => setStep('3b')}
                accessibilityRole="button"
                accessibilityLabel={t.custModeKistein}
              >
                <View style={styles.modeIconCircle}>
                  <Ionicons name="calendar-outline" size={26} color={Colors.primary} />
                </View>
                <View style={styles.modeTextCol}>
                  <Text style={styles.modeBtnTitle} numberOfLines={1}>{t.custModeKistein}</Text>
                  <Text style={styles.modeBtnSub} numberOfLines={1}>
                    {t.addCustKisteinSub}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>
          )}

          {/* Step 3a: Cash */}
          {step === '3a' && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.commonAmountReq}</Text>
                <View style={[styles.inputBox, cashAmtError ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={cashAmount}
                    onChangeText={(v) => {
                      setCashAmtError(null);
                      setCashAmount(v.replace(/[^0-9]/g, ''));
                    }}
                    autoFocus
                  />
                </View>
                {cashAmtError ? <Text style={styles.errText}>{cashAmtError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustForWhatOpt}</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.input}
                    placeholder={t.addCustForWhatPlaceholder}
                    placeholderTextColor={Colors.textSecondary}
                    value={cashNote}
                    onChangeText={setCashNote}
                  />
                </View>
              </View>
            </ScrollView>
          )}

          {/* Step 3b: Kistein */}
          {step === '3b' && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustTotalReq}</Text>
                <View style={[styles.inputBox, kistErrors.kulRaqam ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={kulRaqam}
                    autoFocus
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, kulRaqam: '', advance: '' }));
                      setKulRaqam(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.kulRaqam ? <Text style={styles.errText}>{kistErrors.kulRaqam}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustAdvanceOpt}</Text>
                <View style={[styles.inputBox, kistErrors.advance ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={advance}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, advance: '' }));
                      setAdvance(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.advance ? <Text style={styles.errText}>{kistErrors.advance}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustCountReq}</Text>
                <View style={[styles.inputBox, kistErrors.count ? styles.inputErr : null]}>
                  <Ionicons name="apps-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="6"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={kitniKistein}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, count: '' }));
                      setKitniKistein(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.count ? <Text style={styles.errText}>{kistErrors.count}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustFreqQuestion}</Text>
                <View style={styles.freqRow}>
                  {(
                    [
                      { key: 'weekly', label: t.addCustFreqWeekly },
                      { key: 'monthly', label: t.addCustFreqMonthly },
                      { key: 'custom', label: t.addCustFreqCustom },
                    ] as const
                  ).map((opt) => {
                    const selected = frequency === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        style={({ pressed }) => [
                          styles.freqBtn,
                          selected && styles.freqBtnActive,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          setFrequency(opt.key);
                          if (opt.key !== 'custom') {
                            setKistErrors((e) => ({ ...e, customDay: '' }));
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[styles.freqBtnText, selected && styles.freqBtnTextActive]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {frequency === 'custom' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>{t.addCustCustomDayQuestion} *</Text>
                  <View style={[styles.inputBox, kistErrors.customDay ? styles.inputErr : null]}>
                    <Ionicons name="today-outline" size={20} color={Colors.textSecondary} />
                    <TextInput
                      style={[styles.input, styles.ltr]}
                      placeholder="1 - 28"
                      placeholderTextColor={Colors.textSecondary}
                      keyboardType="numeric"
                      value={customDay}
                      onChangeText={(v) => {
                        setKistErrors((e) => ({ ...e, customDay: '' }));
                        setCustomDay(v.replace(/[^0-9]/g, ''));
                      }}
                      maxLength={2}
                    />
                  </View>
                  {kistErrors.customDay ? (
                    <Text style={styles.errText}>{kistErrors.customDay}</Text>
                  ) : null}
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{t.addCustFirstDueReq}</Text>
                <View style={[styles.inputBox, kistErrors.firstDue ? styles.inputErr : null]}>
                  <Ionicons name="calendar-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={Colors.textSecondary}
                    value={firstDue}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, firstDue: '' }));
                      setFirstDue(v);
                    }}
                    maxLength={10}
                  />
                </View>
                {kistErrors.firstDue ? <Text style={styles.errText}>{kistErrors.firstDue}</Text> : null}
              </View>

              {kistEstimateText ? (
                <Text style={styles.estimateText}>{kistEstimateText}</Text>
              ) : null}
            </ScrollView>
          )}

          {/* Bottom bar */}
          <View style={styles.bottomBar}>
            {step === 1 ? (
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                onPress={handleClose}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.cancelBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t.commonCancel}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                onPress={() => setStep(step === '3a' || step === '3b' ? 2 : 1)}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.cancelBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t.commonBack}
                </Text>
              </Pressable>
            )}

            {step === 1 && (
              <Pressable
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                onPress={goStep2}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.primaryBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t.addCustNextBtn}
                </Text>
              </Pressable>
            )}

            {step === '3a' && (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={saveCash}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text
                    style={styles.primaryBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {t.commonSave}
                  </Text>
                )}
              </Pressable>
            )}

            {step === '3b' && (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={saveKistein}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text
                    style={styles.primaryBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {t.commonSave}
                  </Text>
                )}
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    backgroundColor: Colors.white,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  handle: {
    width: 44,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerLeft: { flex: 1, paddingRight: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  sheetSub: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  closeBtn: {
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: Layout.spacing.md },
  scrollContent: { paddingVertical: 16, gap: 16 },

  voiceCard: {
    backgroundColor: Colors.tint,
    borderWidth: 1.5,
    borderColor: Colors.primaryFixedDim,
    borderRadius: Layout.borderRadius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  voiceCardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: Colors.text },
  speakBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  speakBtnActive: { backgroundColor: '#059669', transform: [{ scale: 1.05 }] },
  speakBtnLabel: { color: Colors.white, fontSize: 11, fontWeight: '700' },

  modeContainer: { padding: Layout.spacing.md, gap: 12 },
  modeQuestion: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 4 },
  modeBtn: {
    minHeight: 72,
    backgroundColor: Colors.cardBackground,
    borderRadius: Layout.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 14,
  },
  modeIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTextCol: { flex: 1, gap: 2 },
  modeBtnTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  modeBtnSub: { fontSize: 13, color: Colors.textSecondary },

  fieldGroup: { gap: 6 },
  label: { fontSize: 14, fontWeight: '700', color: Colors.text },
  inputBox: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputErr: { borderColor: Colors.alertRed, backgroundColor: Colors.alertTint },
  input: { flex: 1, fontSize: 15, color: Colors.text, fontWeight: '500' },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  prefix: { fontSize: 15, fontWeight: '700', color: Colors.text, writingDirection: 'ltr' },
  prefixGreen: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  divider: { width: 1, height: 22, backgroundColor: Colors.border },
  errText: { fontSize: 12, fontWeight: '600', color: Colors.alertRed, paddingHorizontal: 2 },
  estimateText: { fontSize: 13, fontWeight: '600', color: Colors.primary, paddingHorizontal: 2 },
  freqRow: { flexDirection: 'row', gap: 8 },
  freqBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  freqBtnActive: {
    backgroundColor: Colors.tint,
    borderColor: Colors.primary,
  },
  freqBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  freqBtnTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 10,
  },
  cancelBtn: {
    minHeight: Layout.minTouchTarget,
    minWidth: Layout.minLinkTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  primaryBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },
  hintText: { fontSize: 12, color: Colors.textSecondary, textAlign: 'center', marginTop: 6 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
