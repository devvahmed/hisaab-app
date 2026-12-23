export type Language = 'ur' | 'roman' | 'en';

export interface TranslationDictionary {
  // Navigation Tabs
  tabHome: string;
  tabCustomers: string;
  tabSettings: string;

  // Header
  homeTitle: string;
  greeting: string;
  storeName: string;
  notificationsTitle: string;
  notificationsEmpty: string;
  profileTitle: string;

  // Balance Card
  totalBaqayaTitle: string;
  totalReceivablesLabel: string;
  customerCountLabel: (count: number) => string;
  todayDueLabel: string;
  lateDueLabel: string;

  // Section 1: Due Today
  dueTodaySectionTitle: string;
  receiptsCountLabel: (count: number) => string;
  dueStatusSuffix: string;
  remindBtnLabel: string;
  remindAlertTitle: string;
  remindAlertMsg: (name: string) => string;

  // Section 2: Overdue
  overdueSectionTitle: string;
  overdueCountLabel: (count: number) => string;
  daysLateLabel: (count: number) => string;
  callBtnLabel: string;
  callAlertTitle: string;
  callAlertMsg: (name: string) => string;

  // Customer Categories
  catGrocery: string;
  catOilPulses: string;
  catWiring: string;
  catFabric: string;
  catBikeRepair: string;

  // Voice Tip
  voiceTipPrefix: string;
  voiceTipExample: string;
  voiceTipSuffix: string;

  // Mic Button
  micButtonLabel: string;
  micButtonSub: string;

  // Voice Drawer Modal
  listeningTitle: string;
  detectedTitle: string;
  detectedSample: string;
  customerLabel: string;
  creditLabel: string;
  confirmEntryBtn: string;
  entrySavedTitle: string;
  entrySavedMsg: string;

  // --- NEW SCREENS ---

  // Customers Screen
  customersSearchPlaceholder: string;
  filterAll: string;
  filterDueToday: string;
  filterOverdue: string;
  filterSettled: string;
  newCustomerBtn: string;
  addCustomerModalTitle: string;
  addCustomerSubtitle: string;
  speakToAddCustomerBtn: string;
  customerNameLabel: string;
  customerPhoneLabel: string;
  customerCategoryLabel: string;
  initialBalanceLabel: string;
  saveCustomerBtn: string;
  cancelBtn: string;
  customerAddedSuccess: string;
  quickFillVoiceSampleBtn: string;

  // Customer Detail Screen
  customerDetailTitle: string;
  phonePlanSubtitle: string;
  whatsappReminderBtn: string;
  activeKhaataBadge: string;
  totalDealLabel: string;
  advanceReceivedLabel: string;
  paidInstallmentsLabel: string;
  installmentsScheduleTitle: string;
  planDurationBadge: string;
  legendPaid: string;
  legendDue: string;
  legendOverdue: string;
  legendUpcoming: string;
  advancePaidTitle: string;
  installmentNodeTitle: (num: number) => string;
  finalInstallmentTitle: string;
  statusPaid: string;
  statusDue: string;
  statusUpcoming: string;
  statusFinal: string;
  recordPaymentCTA: string;
  voiceUpdateCTA: string;

  // Voice Recording Screen
  voiceRecordingHeading: string;
  voiceRecordingSubtitle: string;
  audioDetectedPill: string;
  examplePromptHeading: string;
  examplePromptText: string;
  smartEntryDescription: string;
  doneBtnLabel: string;
  cancelBtnLabel: string;
  secondsLabel: string;

  // Confirm Entry Screen
  step2Badge: string;
  confirmEntryHeading: string;
  checkBreakdownSubtitle: string;
  voiceBreakdownCardTitle: string;
  itemLabel: string;
  totalAmountLabel: string;
  advancePaidRowLabel: string;
  cashReceivedPill: string;
  installmentsPlanRowLabel: string;
  monthlyInstallmentSuffix: string;
  remainingBalanceLabel: string;
  pleaseConfirmBadge: string;
  firstDueDateLabel: string;
  firstDueDateValue: string;
  nextMonthBadge: string;
  updatedLedgerPreview: string;
  newBalanceLabel: string;
  confirmActionBtn: string;
  recordAgainBtn: string;
  encryptedBackUpStamp: string;
  entryConfirmedSuccess: string;

  // Record Payment Screen
  paymentMiliHeading: string;
  paymentModeCash: string;
  paymentModeDigital: string;
  amountReceivedLabel: string;
  projectedBalanceNote: (amount: string) => string;
  oneTapQuickAmountsLabel: string;
  fullInstallmentChip: string;
  fullBalanceChip: string;
  halfInstallmentChip: string;
  sendReceiptToggle: string;
  savePaymentBtn: string;
  voiceHintRecord: string;
  paymentSavedSuccess: string;

  // Settings Screen
  settingsHeader: string;
  accountDetails: string;
  storePhone: string;
  storeAddress: string;
  languageSectionTitle: string;
  notificationsToggleTitle: string;
  voiceFeedbackToggle: string;
  backupSectionTitle: string;
  backupNowBtn: string;
  appVersionLabel: string;
  accountSectionTitle: string;
  logoutBtn: string;

  // Unified Single-Screen Auth + Shop Setup
  loginNewTitle: string;
  loginNewSubtitle: string;
  loginExistingTitle: string;
  loginExistingSubtitle: string;
  phoneInputLabel: string;
  phoneInputPlaceholder: string;
  shopNameLabel: string;
  shopNamePlaceholder: string;
  ownerNameLabel: string;
  ownerNamePlaceholder: string;
  cityLabel: string;
  cityPlaceholder: string;
  sendCodeBtn: string;
  startBtn: string;
  retrySaveBtn: string;
  existingAccountLink: string;
  createAccountLink: string;
  enterOtpPrompt: string;
  resendCountdown: (sec: number) => string;
  resendOtpBtn: string;
  changeNumberBtn: string;
  invalidPhoneError: string;
  shopNameRequiredError: string;
  ownerNameRequiredError: string;
  wrongOtpError: string;
  shopSaveError: string;
  otpVerifiedNotice: string;

  // Full App i18n (Customers, Detail, Modals, Confirm, Home empty states)
  commonBack: string;
  commonClose: string;
  commonSave: string;
  commonCancel: string;
  commonTryAgain: string;
  commonAmountReq: string;
  commonInvalidAmount: string;
  commonEnterAmount: string;
  commonInvalidDate: string;
  commonNameReq: string;
  commonInvalidPhone: string;
  commonDuplicatePhone: string;
  commonNoteOpt: string;
  commonNotePlaceholder: string;

  homeNoDueToday: string;
  homeNoOverdue: string;
  homeInstallmentLabel: (seq: number) => string;

  custListTitle: string;
  custSearchPlaceholder: string;
  custNoneFound: string;
  custNoneYet: string;
  custModeCash: string;
  custModeKistein: string;
  custShowArchived: (count: number) => string;
  custHideArchived: string;

  addCustTitle: string;
  addCustSpeakTitle: string;
  addCustSpeakBtn: string;
  addCustListeningBtn: string;
  addCustNameReq: string;
  addCustNamePlaceholder: string;
  addCustPhoneReq: string;
  addCustNextBtn: string;
  addCustModeQuestion: string;
  addCustCashSub: string;
  addCustKisteinSub: string;
  addCustForWhatOpt: string;
  addCustForWhatPlaceholder: string;
  addCustTotalReq: string;
  addCustAdvanceOpt: string;
  addCustCountReq: string;
  addCustFreqQuestion: string;
  addCustFreqWeekly: string;
  addCustFreqMonthly: string;
  addCustFreqCustom: string;
  addCustCustomDayQuestion: string;
  addCustFirstDueReq: string;
  addCustPreviewTitle: string;
  addCustLastKistLabel: string;

  detailTitle: string;
  detailWaReminder: string;
  detailBaqaya: string;
  detailKisteinMode: string;
  detailCashMode: string;
  detailSendReceipt: string;
  detailScheduleTitle: string;
  detailEntriesTitle: string;
  detailNoEntries: string;
  detailNotFound: string;
  detailGoBack: string;
  detailUdhaarBtn: string;
  detailWasooliBtn: string;
  detailUdhaarTitle: string;
  detailWasooliTitle: string;
  detailExceedsBalance: string;
  detailStatusPaid: string;
  detailStatusLate: string;
  detailStatusToday: string;
  detailStatusPartly: string;
  detailStatusUpcoming: string;
  detailPaidSuffix: string;
  detailReasonPrefix: string;
  detailNotePrefix: string;
  detailArchivedBadge: string;
  detailPlanSuffix: string;
  detailTypeUdhaar: string;
  detailTypeWasooli: string;
  detailTypeReversal: string;
  detailTypeAdjustment: string;

  detailEditEntryTitle: string;
  detailEditTab: string;
  detailReverseTab: string;
  detailNewAmountReq: string;
  detailEditNoteOpt: string;
  detailEditNotePlaceholder: string;
  detailReverseHint: string;
  detailReverseReasonOpt: string;
  detailReverseReasonPlaceholder: string;
  detailSaveChanges: string;
  detailConfirmReverse: string;
  detailNoChangesErr: string;
  detailShowHistory: (count: number) => string;
  detailHideHistory: string;
  detailEditedTag: string;
  detailReversedTag: string;

  detailReschedTitle: string;
  detailReschedQuestion: string;
  detailReschedNewDateReq: string;
  detailReschedReasonReq: string;
  detailReschedReasonPlaceholder: string;
  detailReschedSubmit: string;
  detailReschedPreset3d: string;
  detailReschedPreset7d: string;
  detailReschedPreset15d: string;
  detailReschedPreset1m: string;

  detailEditCustTitle: string;
  detailArchiveHint: string;
  detailArchiveBtn: string;
  detailConfirmArchiveBtn: string;
  detailRestoreCustBtn: string;

  confirmBadgeText: string;
  confirmUnderstanding: string;
  confirmEditHint: string;
  confirmIntentQuestion: string;
  confirmNeedConfirm: string;
  confirmCustomerReq: string;
  confirmSelectCustomer: string;
  confirmMatchesFound: (count: number) => string;
  confirmHeardLabel: (name: string) => string;
  confirmFromVoice: string;
  confirmNewBalanceAfter: string;
  confirmSaveBtn: string;
  confirmSpeakAgainBtn: string;
  voiceMicUnavailableSub: string;
  voiceRecordedPill: string;
  voiceSpokenSentenceLabel: string;
}

export const translations: Record<Language, TranslationDictionary> = {
  ur: {
    tabHome: 'گھر',
    tabCustomers: 'گاہک',
    tabSettings: 'ترتیبات',

    homeTitle: 'ہوم',
    greeting: 'السلام علیکم، راشد بھائی 👋',
    storeName: 'راشد جنرل اسٹور',
    notificationsTitle: 'اطلاعات',
    notificationsEmpty: 'کوئی نیا نوٹیفکیشن نہیں ہے',
    profileTitle: 'پروفائل',

    totalBaqayaTitle: 'کل بقایا',
    totalReceivablesLabel: 'مجموعی رقم وصول طلب',
    customerCountLabel: (count) => `${count} گاہک`,
    todayDueLabel: 'آج وصولی',
    lateDueLabel: 'لیٹ بقایا',

    dueTodaySectionTitle: 'آج وصولی',
    receiptsCountLabel: (count) => `${count} رسیدیں`,
    dueStatusSuffix: 'واجب الادا',
    remindBtnLabel: 'یاد دہانی',
    remindAlertTitle: 'یاد دہانی',
    remindAlertMsg: (name) => `${name} کو واٹس ایپ یاد دہانی بھیجی گئی۔`,

    overdueSectionTitle: 'لیٹ ہیں',
    overdueCountLabel: (count) => `${count} تاخیر شدہ`,
    daysLateLabel: (count) => `${count} دن اوپر`,
    callBtnLabel: 'تقاضا',
    callAlertTitle: 'تقاضا شیڈول',
    callAlertMsg: (name) => `${name} کو فون کال کے لیے شیڈول کیا گیا۔`,

    catGrocery: 'پرچون کھاتہ',
    catOilPulses: 'تیل اور دالیں',
    catWiring: 'وائرنگ سامان',
    catFabric: 'کپڑا بقایا',
    catBikeRepair: 'بائیک مرمت',

    voiceTipPrefix: 'مثال کے طور پر بولیں: ',
    voiceTipExample: '"طارق بھائی 1500 روپے ادھار"',
    voiceTipSuffix: ' اور کھاتہ خود درج ہو جائے گا۔',

    micButtonLabel: 'بول کر لکھیں',
    micButtonSub: 'آواز سے کھاتہ خود درج کریں',

    listeningTitle: 'سن رہے ہیں...',
    detectedTitle: 'شناخت شدہ اندراج:',
    detectedSample: '"طارق بھائی کو پندرہ سو روپے ادھار سامان دیا"',
    customerLabel: 'گاہک:',
    creditLabel: 'ادھار:',
    confirmEntryBtn: 'اندراج محفوظ کریں',
    entrySavedTitle: 'اندراج محفوظ',
    entrySavedMsg: 'طارق بھائی کو Rs 1,500 کا نیا ادھار کھاتے میں درج کر لیا گیا ہے۔',

    // New Screens Urdu
    customersSearchPlaceholder: 'گاہک کا نام یا فون نمبر تلاش کریں...',
    filterAll: 'تمام',
    filterDueToday: 'آج وصولی',
    filterOverdue: 'لیٹ بقایا',
    filterSettled: 'ادا شدہ',
    newCustomerBtn: 'نیا گاہک',
    addCustomerModalTitle: 'نیا گاہک درج کریں',
    addCustomerSubtitle: 'گاہک کا نام اور فون نمبر لکھیں یا بول کر درج کریں',
    speakToAddCustomerBtn: 'بول کر گاہک بنائیں (آواز سے)',
    customerNameLabel: 'گاہک کا نام',
    customerPhoneLabel: 'موبائل / واٹس ایپ نمبر',
    customerCategoryLabel: 'کھاتہ کی تفصیل (مثلاً پرچون، قسط)',
    initialBalanceLabel: 'شروع کا بقایا / ادھار رقم (اختیاری)',
    saveCustomerBtn: 'گاہک کھاتے میں محفوظ کریں',
    cancelBtn: 'منسوخ کریں',
    customerAddedSuccess: 'نیا گاہک کامیابی سے کھاتے میں شامل کر دیا گیا ہے!',
    quickFillVoiceSampleBtn: 'سیمپل وائس اینٹری سے بھریں',

    customerDetailTitle: 'گاہک کی تفصیل',
    phonePlanSubtitle: 'موبائل فون اقساط • 5 ماہ کا پلان',
    whatsappReminderBtn: 'واٹس ایپ یاد دہانی بھیجیں',
    activeKhaataBadge: 'فعال کھاتہ',
    totalDealLabel: 'کل سودا',
    advanceReceivedLabel: 'ایڈوانس وصول',
    paidInstallmentsLabel: 'ادا شدہ اقساط',
    installmentsScheduleTitle: 'اقساط کا شیڈول',
    planDurationBadge: '5 ماہ پلان',
    legendPaid: 'ادا شدہ',
    legendDue: 'واجب الادا',
    legendOverdue: 'تاخیر',
    legendUpcoming: 'آئندہ',
    advancePaidTitle: 'ایڈوانس رقم',
    installmentNodeTitle: (num) => `قسط نمبر ${num}`,
    finalInstallmentTitle: 'آخری قسط',
    statusPaid: 'ادا شدہ',
    statusDue: 'واجب الادا',
    statusUpcoming: 'آئندہ',
    statusFinal: 'آخری قسط',
    recordPaymentCTA: 'رقم وصول ہوئی (Payment Mili)',
    voiceUpdateCTA: 'آواز سے اندراج کریں',

    voiceRecordingHeading: 'بولیے، میں سن رہا ہوں...',
    voiceRecordingSubtitle: 'بول کر کھاتہ درج کریں',
    audioDetectedPill: 'آواز موصول ہو رہی ہے',
    examplePromptHeading: 'مثال کے طور پر بولیں:',
    examplePromptText: '“علی کو 20 ہزار کا فون دیا، 5 ہزار ایڈوانس، باقی 5 قسطوں میں”',
    smartEntryDescription: 'گاہک کا نام، رقم اور قسطیں خود بخود درج ہو جائیں گی',
    doneBtnLabel: 'ریکارڈنگ مکمل کریں',
    cancelBtnLabel: 'منسوخ کریں',
    secondsLabel: 'سیکنڈ',

    step2Badge: 'مرحلہ ۲: تصدیق',
    confirmEntryHeading: 'کیا یہ ٹھیک ہے؟',
    checkBreakdownSubtitle: 'آواز سے تیار کردہ تفصیلات جانچیں',
    voiceBreakdownCardTitle: 'اسمارٹ کھاتہ سمری',
    itemLabel: 'چیز / سامان',
    totalAmountLabel: 'کل مالیت',
    advancePaidRowLabel: 'ایڈوانس وصولی',
    cashReceivedPill: 'نقد وصول',
    installmentsPlanRowLabel: 'بقایا اقساط',
    monthlyInstallmentSuffix: '/ ماہانہ قسط',
    remainingBalanceLabel: 'کل بقایا',
    pleaseConfirmBadge: 'براہ کرم تصدیق کریں',
    firstDueDateLabel: 'پہلی قسط کی تاریخ',
    firstDueDateValue: '1 Dec • یکم دسمبر',
    nextMonthBadge: 'اگلا مہینہ',
    updatedLedgerPreview: 'نیا کھاتہ بیلنس',
    newBalanceLabel: 'نیا کل ادھار:',
    confirmActionBtn: 'تصدیق کریں اور کھاتے میں لکھیں',
    recordAgainBtn: 'دوبارہ آواز ریکارڈ کریں',
    encryptedBackUpStamp: '100% محفوظ و انکرپٹڈ کلاؤڈ کھاتہ',
    entryConfirmedSuccess: 'کھاتہ کامیابی سے درج ہو گیا!',

    paymentMiliHeading: 'رقم وصول ہوئی',
    paymentModeCash: 'نقد (Cash)',
    paymentModeDigital: 'ایزی پیسہ / جاز کیش',
    amountReceivedLabel: 'وصول شدہ رقم',
    projectedBalanceNote: (amount) => `بقایا رہ جائے گا: ${amount}`,
    oneTapQuickAmountsLabel: 'جلدی چنیں (1-Tap)',
    fullInstallmentChip: 'پوری قسط',
    fullBalanceChip: 'پورا بقایا',
    halfInstallmentChip: 'آدھی رقم',
    sendReceiptToggle: 'گاہک کو واٹس ایپ یا ایس ایم ایس رسید بھیجیں',
    savePaymentBtn: 'وصولی محفوظ کریں',
    voiceHintRecord: 'بولیں: "علی رضا سے 3 ہزار وصول ہوئے"',
    paymentSavedSuccess: 'وصولی کامیابی سے محفوظ کر لی گئی!',

    settingsHeader: 'ترتیبات و پروفائل',
    accountDetails: 'دکان کی تفصیلات',
    storePhone: '+92 300 1234567',
    storeAddress: 'دکان نمبر 14، مین مارکیٹ، لاہور',
    languageSectionTitle: 'ایپ کی زبان منتخب کریں',
    notificationsToggleTitle: 'خودکار واٹس ایپ یاد دہانی الرٹ',
    voiceFeedbackToggle: 'آواز کی فیڈ بیک اور بیپ',
    backupSectionTitle: 'کھاتہ بیک اپ اور ڈیٹا ڈاؤن لوڈ',
    backupNowBtn: 'گوگل ڈرائیو پر بیک اپ لیں',
    appVersionLabel: 'Sbortix کھاتہ ورژن 1.0.0',
    accountSectionTitle: 'اکاؤنٹ',
    logoutBtn: 'لاگ آؤٹ کریں',

    // Unified Auth + Shop Setup (Urdu-first, simple everyday words)
    loginNewTitle: 'نئی دکان بنائیں',
    loginNewSubtitle: 'اپنا کھاتہ شروع کرنے کے لیے دکان کی معلومات لکھیں',
    loginExistingTitle: 'اپنے کھاتے میں داخل ہوں',
    loginExistingSubtitle: 'لاگ اِن کرنے کے لیے اپنا موبائل نمبر لکھیں',
    phoneInputLabel: 'موبائل نمبر',
    phoneInputPlaceholder: '300 1234567',
    shopNameLabel: 'دکان / کاروبار کا نام',
    shopNamePlaceholder: 'مثلاً: بسم اللہ موبائل اسٹور',
    ownerNameLabel: 'آپ کا نام',
    ownerNamePlaceholder: 'مثلاً: راشد احمد',
    cityLabel: 'شہر (اختیاری)',
    cityPlaceholder: 'Karachi',
    sendCodeBtn: 'کوڈ بھیجیں',
    startBtn: 'شروع کریں',
    retrySaveBtn: 'دوبارہ محفوظ کریں',
    existingAccountLink: 'پہلے سے اکاؤنٹ ہے؟ لاگ اِن کریں',
    createAccountLink: 'نیا اکاؤنٹ بنائیں',
    enterOtpPrompt: '4 ہندسوں کا کوڈ لکھیں',
    resendCountdown: (sec) => `دوبارہ بھیجیں (${sec}s)`,
    resendOtpBtn: 'دوبارہ بھیجیں',
    changeNumberBtn: 'نمبر بدلیں',
    invalidPhoneError: 'صحیح موبائل نمبر لکھیں',
    shopNameRequiredError: 'دکان کا نام لکھیں',
    ownerNameRequiredError: 'اپنا نام لکھیں',
    wrongOtpError: 'کوڈ غلط ہے، دوبارہ لکھیں',
    shopSaveError: 'دکان محفوظ نہیں ہو سکی، دوبارہ کوشش کریں',
    otpVerifiedNotice: 'کوڈ کی تصدیق ہو گئی، دکان محفوظ کریں',

    commonBack: 'واپس',
    commonClose: 'بند کریں',
    commonSave: 'محفوظ کریں',
    commonCancel: 'منسوخ کریں',
    commonTryAgain: 'دوبارہ کوشش کریں',
    commonAmountReq: 'رقم *',
    commonInvalidAmount: 'صحیح رقم لکھیں',
    commonEnterAmount: 'رقم لکھیں',
    commonInvalidDate: 'صحیح تاریخ لکھیں (YYYY-MM-DD)',
    commonNameReq: 'گاہک کا نام لکھیں',
    commonInvalidPhone: 'نمبر ٹھیک نہیں، دوبارہ لکھیں',
    commonDuplicatePhone: 'یہ نمبر پہلے سے موجود ہے',
    commonNoteOpt: 'نوٹ (اختیاری)',
    commonNotePlaceholder: 'مثلاً: گلی ۳، دوست کے ذریعے',

    homeNoDueToday: 'آج کوئی قسط باقی نہیں',
    homeNoOverdue: 'کوئی لیٹ قسط نہیں',
    homeInstallmentLabel: (seq) => `قسط ${seq}`,

    custListTitle: 'گاہک',
    custSearchPlaceholder: 'نام یا نمبر ڈھونڈیں...',
    custNoneFound: 'کوئی گاہک نہیں ملا',
    custNoneYet: 'ابھی کوئی گاہک نہیں',
    custModeCash: 'نقد / ادھار',
    custModeKistein: 'اقساط',
    custShowArchived: (count) => `آرکائیو گاہک دیکھیں (${count})`,
    custHideArchived: 'آرکائیو گاہک چھپائیں',

    addCustTitle: 'نیا گاہک',
    addCustSpeakTitle: 'بول کر لکھیں',
    addCustSpeakBtn: 'بولیں',
    addCustListeningBtn: 'سن رہے ہیں...',
    addCustNameReq: 'گاہک کا نام *',
    addCustNamePlaceholder: 'مثلاً: عمران بھائی',
    addCustPhoneReq: 'موبائل نمبر *',
    addCustNextBtn: 'آگے',
    addCustModeQuestion: 'کیسا حساب ہے؟',
    addCustCashSub: 'سیدھا ادھار اور وصولی',
    addCustKisteinSub: 'ماہانہ قسطوں والا حساب',
    addCustForWhatOpt: 'کس چیز کے پیسے (اختیاری)',
    addCustForWhatPlaceholder: 'مثلاً: سامان ادھار',
    addCustTotalReq: 'کل رقم *',
    addCustAdvanceOpt: 'ایڈوانس (اختیاری)',
    addCustCountReq: 'کتنی قسطیں *',
    addCustFreqQuestion: 'کتنے وقت بعد قسط دینی ہے؟',
    addCustFreqWeekly: 'ہر ہفتے',
    addCustFreqMonthly: 'ہر مہینے',
    addCustFreqCustom: 'اپنی مرضی',
    addCustCustomDayQuestion: 'مہینے کی کس تاریخ کو؟',
    addCustFirstDueReq: 'پہلی قسط کی تاریخ *',
    addCustPreviewTitle: 'قسطوں کی تفصیل:',
    addCustLastKistLabel: 'آخری قسط',

    detailTitle: 'گاہک کا حساب',
    detailWaReminder: 'واٹس ایپ یاد دہانی',
    detailBaqaya: 'بقایا',
    detailKisteinMode: 'اقساط حساب',
    detailCashMode: 'سادہ حساب',
    detailSendReceipt: 'رسید بھیجیں',
    detailScheduleTitle: 'قسطوں کا شیڈول',
    detailEntriesTitle: 'حساب کی فہرست',
    detailNoEntries: 'ابھی کوئی حساب نہیں',
    detailNotFound: 'گاہک نہیں ملا',
    detailGoBack: 'واپس جائیں',
    detailUdhaarBtn: 'ادھار لکھیں',
    detailWasooliBtn: 'وصولی لکھیں',
    detailUdhaarTitle: 'ادھار لکھیں',
    detailWasooliTitle: 'وصولی لکھیں',
    detailExceedsBalance: 'رقم بقایا سے زیادہ ہے',
    detailStatusPaid: 'ادا',
    detailStatusLate: 'لیٹ',
    detailStatusToday: 'آج',
    detailStatusPartly: 'ادھورا',
    detailStatusUpcoming: 'باقی',
    detailPaidSuffix: 'ادا',
    detailReasonPrefix: 'وجہ',
    detailNotePrefix: 'نوٹ',
    detailArchivedBadge: 'آرکائیو',
    detailPlanSuffix: 'پلان',
    detailTypeUdhaar: 'ادھار',
    detailTypeWasooli: 'وصولی',
    detailTypeReversal: 'واپسی (منسوخ)',
    detailTypeAdjustment: 'تبدیل',

    detailEditEntryTitle: 'اندراج ٹھیک کریں',
    detailEditTab: 'بدلیں',
    detailReverseTab: 'ختم کریں',
    detailNewAmountReq: 'نئی رقم *',
    detailEditNoteOpt: 'نوٹ / وجہ (اختیاری)',
    detailEditNotePlaceholder: 'مثلاً: صحیح رقم لکھ دی',
    detailReverseHint: 'پرانی انٹری ریکارڈ میں محفوظ رہے گی۔ ایک واپسی انٹری بن کر بقایا خود ٹھیک ہو جائے گا۔',
    detailReverseReasonOpt: 'وجہ (اختیاری)',
    detailReverseReasonPlaceholder: 'مثلاً: غلط انٹری لکھ دی تھی',
    detailSaveChanges: 'تبدیلی محفوظ کریں',
    detailConfirmReverse: 'ہاں، ختم کریں',
    detailNoChangesErr: 'کوئی تبدیلی نہیں کی گئی',
    detailShowHistory: (count) => `پرانا ریکارڈ دیکھیں (${count})`,
    detailHideHistory: 'پرانا ریکارڈ چھپائیں',
    detailEditedTag: 'بدلا گیا',
    detailReversedTag: 'ختم کیا',

    detailReschedTitle: 'قسط کی تاریخ بدلیں',
    detailReschedQuestion: 'کتنا آگے بڑھائیں؟',
    detailReschedNewDateReq: 'نئی تاریخ (YYYY-MM-DD) *',
    detailReschedReasonReq: 'وجہ *',
    detailReschedReasonPlaceholder: 'مثلاً: گاہک نے اگلے ہفتے کا وعدہ کیا',
    detailReschedSubmit: 'تاریخ بدلیں',
    detailReschedPreset3d: '+۳ دن',
    detailReschedPreset7d: '+۷ دن',
    detailReschedPreset15d: '+۱۵ دن',
    detailReschedPreset1m: '+۱ مہینہ',

    detailEditCustTitle: 'گاہک کی معلومات',
    detailArchiveHint: 'گاہک آرکائیو کرنے سے حساب ڈیلیٹ نہیں ہوگا — آپ بعد میں واپس شامل کر سکتے ہیں۔',
    detailArchiveBtn: 'گاہک آرکائیو کریں',
    detailConfirmArchiveBtn: 'ہاں، آرکائیو کریں',
    detailRestoreCustBtn: 'واپس شامل کریں',

    confirmBadgeText: 'تصدیق کریں',
    confirmUnderstanding: 'سمجھ رہا ہوں...',
    confirmEditHint: 'محفوظ کرنے سے پہلے کوئی بھی چیز ٹیپ کر کے بدل سکتے ہیں۔',
    confirmIntentQuestion: 'کیا لکھنا ہے؟ *',
    confirmNeedConfirm: 'تصدیق کریں',
    confirmCustomerReq: 'گاہک *',
    confirmSelectCustomer: 'گاہک چنیں...',
    confirmMatchesFound: (count) => `${count} گاہک ملے`,
    confirmHeardLabel: (name) => `سنا گیا: ${name}`,
    confirmFromVoice: 'آواز سے ملا',
    confirmNewBalanceAfter: 'نیا بقایا (محفوظ کرنے کے بعد)',
    confirmSaveBtn: 'محفوظ کریں',
    confirmSpeakAgainBtn: 'دوبارہ بولیں',
    voiceMicUnavailableSub: 'مائیک دستیاب نہیں — نیچے بٹن دبا کر سیمپل بھر لیں',
    voiceRecordedPill: 'آواز درج ہو گئی',
    voiceSpokenSentenceLabel: 'لکھا گیا جملہ:',
  },

  roman: {
    tabHome: 'Home',
    tabCustomers: 'Customers',
    tabSettings: 'Settings',

    homeTitle: 'Home',
    greeting: 'Assalam-o-Alaikum, Rashid Bhai 👋',
    storeName: 'Rashid General Store',
    notificationsTitle: 'Notifications',
    notificationsEmpty: 'Koi naya notification nahi hai',
    profileTitle: 'Profile',

    totalBaqayaTitle: 'Kul Baqaya',
    totalReceivablesLabel: 'Kul lene wale paise',
    customerCountLabel: (count) => `${count} Customers`,
    todayDueLabel: 'Aaj ke paise',
    lateDueLabel: 'Late paise',

    dueTodaySectionTitle: 'Aaj lene hain',
    receiptsCountLabel: (count) => `${count} Raseedein`,
    dueStatusSuffix: 'Aaj due hai',
    remindBtnLabel: 'Yaad dilayein',
    remindAlertTitle: 'Reminder',
    remindAlertMsg: (name) => `${name} ko WhatsApp message bhej diya gaya.`,

    overdueSectionTitle: 'Late Hain',
    overdueCountLabel: (count) => `${count} Late`,
    daysLateLabel: (count) => `${count} Din Late`,
    callBtnLabel: 'Call karein',
    callAlertTitle: 'Call',
    callAlertMsg: (name) => `${name} ko call karne ke liye set kar diya.`,

    catGrocery: 'Parchoon Khaata',
    catOilPulses: 'Tail aur Daalein',
    catWiring: 'Wiring Saaman',
    catFabric: 'Kapra Baqaya',
    catBikeRepair: 'Bike Marammat',

    voiceTipPrefix: 'Jaise bolein: ',
    voiceTipExample: '"Tariq bhai 1500 rupay udhaar"',
    voiceTipSuffix: ' aur khaata khud likha jayega.',

    micButtonLabel: 'Bol Kar Likhein',
    micButtonSub: 'Awaaz se entry khud likhein',

    listeningTitle: 'Sun raha hoon...',
    detectedTitle: 'Yeh samajh aaya:',
    detectedSample: '"Tariq bhai ko 1500 rupay ka udhaar diya"',
    customerLabel: 'Customer:',
    creditLabel: 'Udhaar:',
    confirmEntryBtn: 'Save Karein',
    entrySavedTitle: 'Save Ho Gaya',
    entrySavedMsg: 'Tariq bhai ka Rs 1,500 ka udhaar save ho gaya hai.',

    // New Screens Roman (Casual everyday language)
    customersSearchPlaceholder: 'Naam ya number search karein...',
    filterAll: 'Sab',
    filterDueToday: 'Aaj wale',
    filterOverdue: 'Late wale',
    filterSettled: 'Clear',
    newCustomerBtn: 'Naya Customer',
    addCustomerModalTitle: 'Naya Customer Add Karein',
    addCustomerSubtitle: 'Naam aur number likhein ya bol kar add karein',
    speakToAddCustomerBtn: 'Bol Kar Add Karein',
    customerNameLabel: 'Customer ka naam',
    customerPhoneLabel: 'Mobile / WhatsApp number',
    customerCategoryLabel: 'Khaata type (e.g. Parchoon, Kist)',
    initialBalanceLabel: 'Pehle ka baqaya (Optional)',
    saveCustomerBtn: 'Customer Save Karein',
    cancelBtn: 'Cancel',
    customerAddedSuccess: 'Naya customer add ho gaya!',
    quickFillVoiceSampleBtn: 'Sample Se Bharein',

    customerDetailTitle: 'Customer ka Hisab',
    phonePlanSubtitle: 'Mobile Phone Kist Plan (5m)',
    whatsappReminderBtn: 'WhatsApp Reminder Bhejein',
    activeKhaataBadge: 'Active Khaata',
    totalDealLabel: 'Kul Raqam',
    advanceReceivedLabel: 'Advance Mila',
    paidInstallmentsLabel: 'Jama Kistein',
    installmentsScheduleTitle: 'Kiston ka Schedule',
    planDurationBadge: '5 Months Plan',
    legendPaid: 'Paid',
    legendDue: 'Due',
    legendOverdue: 'Late',
    legendUpcoming: 'Aage wali',
    advancePaidTitle: 'Advance Mila',
    installmentNodeTitle: (num) => `Kist ${num}`,
    finalInstallmentTitle: 'Aakhri Kist',
    statusPaid: 'Paid',
    statusDue: 'Aaj Due',
    statusUpcoming: 'Aage wali',
    statusFinal: 'Final Kist',
    recordPaymentCTA: 'Payment Mili',
    voiceUpdateCTA: 'Bol Kar Update Karein',

    voiceRecordingHeading: 'Boliye, main sun raha hoon...',
    voiceRecordingSubtitle: 'Bol kar entry likhein',
    audioDetectedPill: 'Awaaz aa rahi hai',
    examplePromptHeading: 'Jaise aise bolein:',
    examplePromptText: '“Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein”',
    smartEntryDescription: 'Naam, paise aur kistein khud set ho jayengi',
    doneBtnLabel: 'Ho Gaya',
    cancelBtnLabel: 'Cancel',
    secondsLabel: 'Sec',

    step2Badge: 'Step 2: Check Karein',
    confirmEntryHeading: 'Kya yeh theek hai?',
    checkBreakdownSubtitle: 'Save karne se pehle check kar lein',
    voiceBreakdownCardTitle: 'Entry ki Details',
    itemLabel: 'Cheez / Saaman',
    totalAmountLabel: 'Kul Paise',
    advancePaidRowLabel: 'Advance Mila',
    cashReceivedPill: 'Cash Mila',
    installmentsPlanRowLabel: 'Baqi Kistein',
    monthlyInstallmentSuffix: '/ Mahina',
    remainingBalanceLabel: 'Kul Baqaya',
    pleaseConfirmBadge: 'Check kar lein',
    firstDueDateLabel: 'Pehli Kist ki Date',
    firstDueDateValue: '1 Dec (Agla Mahina)',
    nextMonthBadge: 'Agla Mahina',
    updatedLedgerPreview: 'Naya Balance',
    newBalanceLabel: 'Naya Kul Udhaar:',
    confirmActionBtn: 'Confirm & Save',
    recordAgainBtn: 'Dobara Bolein',
    encryptedBackUpStamp: '100% Safe & Cloud Backup',
    entryConfirmedSuccess: 'Entry save ho gayi!',

    paymentMiliHeading: 'Payment Mili',
    paymentModeCash: 'Cash',
    paymentModeDigital: 'EasyPaisa / JazzCash',
    amountReceivedLabel: 'Kitne paise mile',
    projectedBalanceNote: (amount) => `Baqi reh jayega: ${amount}`,
    oneTapQuickAmountsLabel: 'Jaldi Chunein',
    fullInstallmentChip: 'Poori Kist',
    fullBalanceChip: 'Poora Baqaya',
    halfInstallmentChip: 'Aadhe Paise',
    sendReceiptToggle: 'Customer ko WhatsApp raseed bhejein',
    savePaymentBtn: 'Payment Save Karein',
    voiceHintRecord: 'Bolein: "Ali Raza se 3 hazar mile"',
    paymentSavedSuccess: 'Payment save ho gayi!',

    settingsHeader: 'Settings & Profile',
    accountDetails: 'Dukaan ki Details',
    storePhone: '+92 300 1234567',
    storeAddress: 'Shop #14, Main Market, Lahore',
    languageSectionTitle: 'App ki Language Chunein',
    notificationsToggleTitle: 'Auto WhatsApp Reminders',
    voiceFeedbackToggle: 'Voice Sound & Beep',
    backupSectionTitle: 'Data Backup & Export',
    backupNowBtn: 'Google Drive Backup Lein',
    appVersionLabel: 'Sbortix Khaata Version 1.0.0',
    accountSectionTitle: 'Account',
    logoutBtn: 'Logout',

    // Unified Auth + Shop Setup (Casual Roman Urdu)
    loginNewTitle: 'Naya Khaata Shuru Karein',
    loginNewSubtitle: 'Apni dukaan aur naam likh kar shuru karein',
    loginExistingTitle: 'Login Karein',
    loginExistingSubtitle: 'Apna mobile number likhein',
    phoneInputLabel: 'Mobile number',
    phoneInputPlaceholder: '300 1234567',
    shopNameLabel: 'Dukaan / Business ka naam',
    shopNamePlaceholder: 'Jaise: Bismillah Mobile Store',
    ownerNameLabel: 'Aapka naam',
    ownerNamePlaceholder: 'Jaise: Rashid Ahmed',
    cityLabel: 'Shehar',
    cityPlaceholder: 'Karachi',
    sendCodeBtn: 'Code bhejein',
    startBtn: 'Shuru karein',
    retrySaveBtn: 'Dobara try karein',
    existingAccountLink: 'Pehle se account hai? Login',
    createAccountLink: 'Naya account banayein',
    enterOtpPrompt: '4-digit code likhein',
    resendCountdown: (sec) => `Dobara bhejein (${sec}s)`,
    resendOtpBtn: 'Dobara bhejein',
    changeNumberBtn: 'Number badlein',
    invalidPhoneError: 'Sahih mobile number likhein',
    shopNameRequiredError: 'Dukaan ka naam likhein',
    ownerNameRequiredError: 'Apna naam likhein',
    wrongOtpError: 'Code galat hai, dobara likhein',
    shopSaveError: 'Dukaan save nahi hui, dobara try karein',
    otpVerifiedNotice: 'Code verify ho gaya, ab save karein',

    commonBack: 'Wapas',
    commonClose: 'Band karein',
    commonSave: 'Save karein',
    commonCancel: 'Cancel',
    commonTryAgain: 'Dobara try karein',
    commonAmountReq: 'Paise *',
    commonInvalidAmount: 'Sahih paise likhein',
    commonEnterAmount: 'Paise likhein',
    commonInvalidDate: 'Sahih date likhein (YYYY-MM-DD)',
    commonNameReq: 'Customer ka naam likhein',
    commonInvalidPhone: 'Number theek nahi, dobara likhein',
    commonDuplicatePhone: 'Yeh number pehle se save hai',
    commonNoteOpt: 'Note (optional)',
    commonNotePlaceholder: 'Jaise: gali 3, dost ke zariye',

    homeNoDueToday: 'Aaj koi kist nahi leni',
    homeNoOverdue: 'Koi late kist nahi',
    homeInstallmentLabel: (seq) => `Kist ${seq}`,

    custListTitle: 'Customers',
    custSearchPlaceholder: 'Naam ya number search karein...',
    custNoneFound: 'Koi customer nahi mila',
    custNoneYet: 'Abhi koi customer nahi',
    custModeCash: 'Cash',
    custModeKistein: 'Kistein',
    custShowArchived: (count) => `Archive customers dekhein (${count})`,
    custHideArchived: 'Archive customers chhupayein',

    addCustTitle: 'Naya Customer',
    addCustSpeakTitle: 'Bol kar likhein',
    addCustSpeakBtn: 'Bolein',
    addCustListeningBtn: 'Sun raha hoon...',
    addCustNameReq: 'Customer ka naam *',
    addCustNamePlaceholder: 'Jaise: Imran Bhai',
    addCustPhoneReq: 'Mobile number *',
    addCustNextBtn: 'Aage',
    addCustModeQuestion: 'Kaisa hisab hai?',
    addCustCashSub: 'Seedha udhaar aur payment',
    addCustKisteinSub: 'Kiston wala hisab',
    addCustForWhatOpt: 'Kis cheez ke paise (optional)',
    addCustForWhatPlaceholder: 'Jaise: saman udhaar',
    addCustTotalReq: 'Kul paise *',
    addCustAdvanceOpt: 'Advance (optional)',
    addCustCountReq: 'Kitni kistein *',
    addCustFreqQuestion: 'Kist kab kab leni hai?',
    addCustFreqWeekly: 'Har hafte',
    addCustFreqMonthly: 'Har mahine',
    addCustFreqCustom: 'Apni marzi ki date',
    addCustCustomDayQuestion: 'Mahine ki kis date ko?',
    addCustFirstDueReq: 'Pehli kist ki date *',
    addCustPreviewTitle: 'Kiston ka hisab:',
    addCustLastKistLabel: 'Aakhri kist',

    detailTitle: 'Customer ka Hisab',
    detailWaReminder: 'WhatsApp Reminder',
    detailBaqaya: 'Baqaya',
    detailKisteinMode: 'Kistein hisab',
    detailCashMode: 'Cash hisab',
    detailSendReceipt: 'Raseed bhejein',
    detailScheduleTitle: 'Kiston ka Schedule',
    detailEntriesTitle: 'Hisab ki List',
    detailNoEntries: 'Abhi koi hisab nahi',
    detailNotFound: 'Customer nahi mila',
    detailGoBack: 'Wapas jayein',
    detailUdhaarBtn: 'Udhaar likhein',
    detailWasooliBtn: 'Payment mili',
    detailUdhaarTitle: 'Udhaar likhein',
    detailWasooliTitle: 'Payment mili',
    detailExceedsBalance: 'Paise baqaya se zyada hain',
    detailStatusPaid: 'Paid',
    detailStatusLate: 'Late',
    detailStatusToday: 'Aaj',
    detailStatusPartly: 'Aadha mila',
    detailStatusUpcoming: 'Baqi',
    detailPaidSuffix: 'mila',
    detailReasonPrefix: 'Wajah',
    detailNotePrefix: 'Note',
    detailArchivedBadge: 'Archive',
    detailPlanSuffix: 'Plan',
    detailTypeUdhaar: 'Udhaar',
    detailTypeWasooli: 'Payment',
    detailTypeReversal: 'Wapas',
    detailTypeAdjustment: 'Change',

    detailEditEntryTitle: 'Entry theek karein',
    detailEditTab: 'Edit karein',
    detailReverseTab: 'Hata dein',
    detailNewAmountReq: 'Naye paise *',
    detailEditNoteOpt: 'Note / Wajah (optional)',
    detailEditNotePlaceholder: 'Jaise: sahih paise likh diye',
    detailReverseHint: 'Purani entry record mein safe rahegi. Yeh hat kar baqaya khud theek ho jayega.',
    detailReverseReasonOpt: 'Wajah (optional)',
    detailReverseReasonPlaceholder: 'Jaise: ghalati se likh diya tha',
    detailSaveChanges: 'Save karein',
    detailConfirmReverse: 'Haan, hata dein',
    detailNoChangesErr: 'Koi change nahi kiya',
    detailShowHistory: (count) => `Purana record dekhein (${count})`,
    detailHideHistory: 'Purana record chhupayein',
    detailEditedTag: 'Edit hua',
    detailReversedTag: 'Hataya gaya',

    detailReschedTitle: 'Kist ki Date Badlein',
    detailReschedQuestion: 'Kitna aage barhayein?',
    detailReschedNewDateReq: 'Nayi date (YYYY-MM-DD) *',
    detailReschedReasonReq: 'Wajah *',
    detailReschedReasonPlaceholder: 'Jaise: customer ne agle hafte ka kaha',
    detailReschedSubmit: 'Date badlein',
    detailReschedPreset3d: '+3 din',
    detailReschedPreset7d: '+7 din',
    detailReschedPreset15d: '+15 din',
    detailReschedPreset1m: '+1 mahina',

    detailEditCustTitle: 'Customer Details',
    detailArchiveHint: 'Archive karne se hisab delete nahi hoga — baad mein wapas add kar sakte hain.',
    detailArchiveBtn: 'Customer archive karein',
    detailConfirmArchiveBtn: 'Haan, archive karein',
    detailRestoreCustBtn: 'Wapas active karein',

    confirmBadgeText: 'Check karein',
    confirmUnderstanding: 'Samajh raha hoon...',
    confirmEditHint: 'Save karne se pehle kuch bhi tap karke change kar sakte hain.',
    confirmIntentQuestion: 'Kya likhna hai? *',
    confirmNeedConfirm: 'Check karein',
    confirmCustomerReq: 'Customer *',
    confirmSelectCustomer: 'Customer chunein...',
    confirmMatchesFound: (count) => `${count} customers mile`,
    confirmHeardLabel: (name) => `Suna: ${name}`,
    confirmFromVoice: 'Awaaz se mila',
    confirmNewBalanceAfter: 'Naya balance (save ke baad)',
    confirmSaveBtn: 'Save karein',
    confirmSpeakAgainBtn: 'Dobara bolein',
    voiceMicUnavailableSub: 'Mic nahi chal raha — neechay button daba kar sample bhar lein',
    voiceRecordedPill: 'Awaaz record ho gayi',
    voiceSpokenSentenceLabel: 'Aapne yeh bola:',
  },

  en: {
    tabHome: 'Home',
    tabCustomers: 'Customers',
    tabSettings: 'Settings',

    homeTitle: 'Home',
    greeting: 'Welcome, Rashid Bhai 👋',
    storeName: 'Rashid General Store',
    notificationsTitle: 'Notifications',
    notificationsEmpty: 'No new notifications',
    profileTitle: 'Profile',

    totalBaqayaTitle: 'Total Outstanding',
    totalReceivablesLabel: 'Total Receivables',
    customerCountLabel: (count) => `${count} Customers`,
    todayDueLabel: 'Due Today',
    lateDueLabel: 'Overdue',

    dueTodaySectionTitle: 'Due Today',
    receiptsCountLabel: (count) => `${count} Receipts`,
    dueStatusSuffix: 'Due',
    remindBtnLabel: 'Remind',
    remindAlertTitle: 'Reminder Sent',
    remindAlertMsg: (name) => `WhatsApp reminder sent to ${name}.`,

    overdueSectionTitle: 'Overdue Accounts',
    overdueCountLabel: (count) => `${count} Overdue`,
    daysLateLabel: (count) => `${count} Days Late`,
    callBtnLabel: 'Call',
    callAlertTitle: 'Call Scheduled',
    callAlertMsg: (name) => `Call scheduled for ${name}.`,

    catGrocery: 'Grocery Account',
    catOilPulses: 'Oil & Pulses',
    catWiring: 'Wiring Goods',
    catFabric: 'Fabric Due',
    catBikeRepair: 'Bike Repair',

    voiceTipPrefix: 'For example, say: ',
    voiceTipExample: '"Tariq bhai 1500 rupees credit"',
    voiceTipSuffix: ' and it will automatically be recorded.',

    micButtonLabel: 'Tap to Speak',
    micButtonSub: 'Speak to auto-record entry',

    listeningTitle: 'Listening...',
    detectedTitle: 'Detected Entry:',
    detectedSample: '"Gave 1,500 rupees credit goods to Tariq Bhai"',
    customerLabel: 'Customer:',
    creditLabel: 'Credit:',
    confirmEntryBtn: 'Confirm Ledger Entry',
    entrySavedTitle: 'Entry Saved',
    entrySavedMsg: 'New credit of Rs 1,500 has been recorded for Tariq Bhai.',

    // New Screens English
    customersSearchPlaceholder: 'Search customer name or phone...',
    filterAll: 'All',
    filterDueToday: 'Due Today',
    filterOverdue: 'Overdue',
    filterSettled: 'Settled',
    newCustomerBtn: 'Add Customer',
    addCustomerModalTitle: 'Add New Customer',
    addCustomerSubtitle: 'Type customer details or speak to add instantly',
    speakToAddCustomerBtn: 'Speak to Add Customer (Voice)',
    customerNameLabel: 'Customer Name',
    customerPhoneLabel: 'Mobile / WhatsApp Number',
    customerCategoryLabel: 'Category / Ledger Note (e.g. Grocery, Installment)',
    initialBalanceLabel: 'Initial Balance / Credit (Optional)',
    saveCustomerBtn: 'Save Customer to Ledger',
    cancelBtn: 'Cancel',
    customerAddedSuccess: 'New customer has been successfully added to your ledger!',
    quickFillVoiceSampleBtn: 'Auto-Fill Voice Sample',

    customerDetailTitle: 'Customer Details',
    phonePlanSubtitle: 'Mobile Phone Plan • 5 Months',
    whatsappReminderBtn: 'Send WhatsApp Reminder',
    activeKhaataBadge: 'Active Account',
    totalDealLabel: 'Total Deal',
    advanceReceivedLabel: 'Advance Paid',
    paidInstallmentsLabel: 'Paid Installments',
    installmentsScheduleTitle: 'Installments Schedule',
    planDurationBadge: '5 Months Plan',
    legendPaid: 'Paid',
    legendDue: 'Due',
    legendOverdue: 'Overdue',
    legendUpcoming: 'Upcoming',
    advancePaidTitle: 'Advance Paid',
    installmentNodeTitle: (num) => `Installment ${num}`,
    finalInstallmentTitle: 'Final Installment',
    statusPaid: 'Paid',
    statusDue: 'Due Soon',
    statusUpcoming: 'Upcoming',
    statusFinal: 'Final',
    recordPaymentCTA: 'Record Payment (Payment Mili)',
    voiceUpdateCTA: 'Speak to Update Entry',

    voiceRecordingHeading: 'Listening, please speak...',
    voiceRecordingSubtitle: 'Speak to record ledger entry',
    audioDetectedPill: 'Audio Detected',
    examplePromptHeading: 'Example voice command:',
    examplePromptText: '“Gave 20,000 phone to Ali, 5,000 advance, rest in 5 installments”',
    smartEntryDescription: 'Customer name, amount, and installments will be parsed automatically',
    doneBtnLabel: 'Done Recording',
    cancelBtnLabel: 'Cancel',
    secondsLabel: 'Sec',

    step2Badge: 'Step 2: Confirm',
    confirmEntryHeading: 'Is this correct?',
    checkBreakdownSubtitle: 'Check voice-generated breakdown',
    voiceBreakdownCardTitle: 'Smart Ledger Summary',
    itemLabel: 'Item / Product',
    totalAmountLabel: 'Total Amount',
    advancePaidRowLabel: 'Advance Paid',
    cashReceivedPill: 'Cash Paid',
    installmentsPlanRowLabel: 'Installments Plan',
    monthlyInstallmentSuffix: '/ Month',
    remainingBalanceLabel: 'Remaining Balance',
    pleaseConfirmBadge: 'Please confirm date',
    firstDueDateLabel: 'First Installment Date',
    firstDueDateValue: '1 Dec (Next Month)',
    nextMonthBadge: 'Next Month',
    updatedLedgerPreview: 'Updated Ledger Balance',
    newBalanceLabel: 'New Total Balance:',
    confirmActionBtn: 'Confirm & Save to Ledger',
    recordAgainBtn: 'Record Voice Again',
    encryptedBackUpStamp: '100% Encrypted & Backed up Cloud Ledger',
    entryConfirmedSuccess: 'Entry recorded into ledger successfully!',

    paymentMiliHeading: 'Record Payment',
    paymentModeCash: 'Cash',
    paymentModeDigital: 'EasyPaisa / JazzCash',
    amountReceivedLabel: 'Received Amount',
    projectedBalanceNote: (amount) => `Remaining balance will be: ${amount}`,
    oneTapQuickAmountsLabel: 'Quick Select (1-Tap)',
    fullInstallmentChip: 'Full Installment',
    fullBalanceChip: 'Full Balance',
    halfInstallmentChip: 'Half Amount',
    sendReceiptToggle: 'Send WhatsApp / SMS Receipt to Customer',
    savePaymentBtn: 'Save Received Payment',
    voiceHintRecord: 'Say: "Received 3 thousand from Ali Raza"',
    paymentSavedSuccess: 'Payment recorded successfully!',

    settingsHeader: 'Settings & Profile',
    accountDetails: 'Store Profile',
    storePhone: '+92 300 1234567',
    storeAddress: 'Shop #14, Main Market, Lahore',
    languageSectionTitle: 'Select Application Language',
    notificationsToggleTitle: 'Automated WhatsApp Reminders',
    voiceFeedbackToggle: 'Voice Feedback & Haptic Beep',
    backupSectionTitle: 'Cloud Backup & Export',
    backupNowBtn: 'Backup to Google Drive',
    appVersionLabel: 'Sbortix Ledger Version 1.0.0',
    accountSectionTitle: 'Account',
    logoutBtn: 'Log Out',

    // Unified Auth + Shop Setup (English)
    loginNewTitle: 'Create Shop Account',
    loginNewSubtitle: 'Enter your shop details and mobile number to get started',
    loginExistingTitle: 'Welcome Back',
    loginExistingSubtitle: 'Enter your registered mobile number to sign in',
    phoneInputLabel: 'Mobile Number',
    phoneInputPlaceholder: '300 1234567',
    shopNameLabel: 'Shop / Business Name',
    shopNamePlaceholder: 'e.g. Bismillah Mobile Store',
    ownerNameLabel: 'Your Name',
    ownerNamePlaceholder: 'e.g. Rashid Ahmed',
    cityLabel: 'City (Optional)',
    cityPlaceholder: 'Karachi',
    sendCodeBtn: 'Send Code',
    startBtn: 'Get Started',
    retrySaveBtn: 'Retry Save',
    existingAccountLink: 'Already have an account? Login',
    createAccountLink: 'Create a new account',
    enterOtpPrompt: 'Enter 4-digit code',
    resendCountdown: (sec) => `Resend (${sec}s)`,
    resendOtpBtn: 'Resend code',
    changeNumberBtn: 'Change number',
    invalidPhoneError: 'Enter a valid mobile number',
    shopNameRequiredError: 'Enter shop name',
    ownerNameRequiredError: 'Enter your name',
    wrongOtpError: 'Wrong code, please try again',
    shopSaveError: 'Could not save shop, please try again',
    otpVerifiedNotice: 'Code verified, tap below to save your shop',

    commonBack: 'Back',
    commonClose: 'Close',
    commonSave: 'Save',
    commonCancel: 'Cancel',
    commonTryAgain: 'Please try again',
    commonAmountReq: 'Amount *',
    commonInvalidAmount: 'Enter a valid amount',
    commonEnterAmount: 'Enter amount',
    commonInvalidDate: 'Enter a valid date (YYYY-MM-DD)',
    commonNameReq: 'Enter customer name',
    commonInvalidPhone: 'Invalid number, please re-enter',
    commonDuplicatePhone: 'This number already exists',
    commonNoteOpt: 'Note (optional)',
    commonNotePlaceholder: 'e.g. Street 3, referred by friend',

    homeNoDueToday: 'No installment due today',
    homeNoOverdue: 'No overdue installments',
    homeInstallmentLabel: (seq) => `Installment ${seq}`,

    custListTitle: 'Customers',
    custSearchPlaceholder: 'Search name or number...',
    custNoneFound: 'No customer found',
    custNoneYet: 'No customers yet',
    custModeCash: 'Cash',
    custModeKistein: 'Installments',
    custShowArchived: (count) => `View archived (${count})`,
    custHideArchived: 'Hide archived',

    addCustTitle: 'New Customer',
    addCustSpeakTitle: 'Speak to fill',
    addCustSpeakBtn: 'Speak',
    addCustListeningBtn: 'Listening...',
    addCustNameReq: 'Customer name *',
    addCustNamePlaceholder: 'e.g. Imran Bhai',
    addCustPhoneReq: 'Mobile number *',
    addCustNextBtn: 'Next',
    addCustModeQuestion: 'What type of account?',
    addCustCashSub: 'Simple credit and payments',
    addCustKisteinSub: 'Scheduled installment plan',
    addCustForWhatOpt: 'Item / Note (optional)',
    addCustForWhatPlaceholder: 'e.g. Credit goods',
    addCustTotalReq: 'Total amount *',
    addCustAdvanceOpt: 'Advance (optional)',
    addCustCountReq: 'Number of installments *',
    addCustFreqQuestion: 'How often are installments due?',
    addCustFreqWeekly: 'Weekly',
    addCustFreqMonthly: 'Monthly',
    addCustFreqCustom: 'Custom day',
    addCustCustomDayQuestion: 'Which day of the month?',
    addCustFirstDueReq: 'First due date *',
    addCustPreviewTitle: 'Schedule preview:',
    addCustLastKistLabel: 'Last installment',

    detailTitle: 'Customer Account',
    detailWaReminder: 'WhatsApp Reminder',
    detailBaqaya: 'Balance',
    detailKisteinMode: 'Installment account',
    detailCashMode: 'Cash account',
    detailSendReceipt: 'Send Receipt',
    detailScheduleTitle: 'Installment Schedule',
    detailEntriesTitle: 'Ledger Entries',
    detailNoEntries: 'No entries yet',
    detailNotFound: 'Customer not found',
    detailGoBack: 'Go back',
    detailUdhaarBtn: 'Add Credit',
    detailWasooliBtn: 'Add Payment',
    detailUdhaarTitle: 'Record Credit',
    detailWasooliTitle: 'Record Payment',
    detailExceedsBalance: 'Amount exceeds remaining balance',
    detailStatusPaid: 'Paid',
    detailStatusLate: 'Late',
    detailStatusToday: 'Today',
    detailStatusPartly: 'Partly paid',
    detailStatusUpcoming: 'Upcoming',
    detailPaidSuffix: 'paid',
    detailReasonPrefix: 'Reason',
    detailNotePrefix: 'Note',
    detailArchivedBadge: 'Archived',
    detailPlanSuffix: 'Plan',
    detailTypeUdhaar: 'Credit',
    detailTypeWasooli: 'Payment',
    detailTypeReversal: 'Reversal',
    detailTypeAdjustment: 'Adjustment',

    detailEditEntryTitle: 'Edit Entry',
    detailEditTab: 'Edit',
    detailReverseTab: 'Reverse',
    detailNewAmountReq: 'New amount *',
    detailEditNoteOpt: 'Note / Reason (optional)',
    detailEditNotePlaceholder: 'e.g. corrected amount',
    detailReverseHint: 'The original entry stays safely in history. A reversal entry will restore the balance.',
    detailReverseReasonOpt: 'Reason (optional)',
    detailReverseReasonPlaceholder: 'e.g. entered by mistake',
    detailSaveChanges: 'Save changes',
    detailConfirmReverse: 'Yes, reverse entry',
    detailNoChangesErr: 'No changes made',
    detailShowHistory: (count) => `View history (${count})`,
    detailHideHistory: 'Hide history',
    detailEditedTag: 'Edited',
    detailReversedTag: 'Reversed',

    detailReschedTitle: 'Reschedule Installment',
    detailReschedQuestion: 'Move due date forward by:',
    detailReschedNewDateReq: 'New date (YYYY-MM-DD) *',
    detailReschedReasonReq: 'Reason *',
    detailReschedReasonPlaceholder: 'e.g. customer promised next week',
    detailReschedSubmit: 'Update date',
    detailReschedPreset3d: '+3 days',
    detailReschedPreset7d: '+7 days',
    detailReschedPreset15d: '+15 days',
    detailReschedPreset1m: '+1 month',

    detailEditCustTitle: 'Customer Details',
    detailArchiveHint: 'Archiving keeps all ledger history intact — you can restore this customer anytime.',
    detailArchiveBtn: 'Archive customer',
    detailConfirmArchiveBtn: 'Yes, archive',
    detailRestoreCustBtn: 'Restore customer',

    confirmBadgeText: 'Confirm',
    confirmUnderstanding: 'Understanding...',
    confirmEditHint: 'Tap any field below to edit before saving.',
    confirmIntentQuestion: 'Entry type *',
    confirmNeedConfirm: 'Needs check',
    confirmCustomerReq: 'Customer *',
    confirmSelectCustomer: 'Select customer...',
    confirmMatchesFound: (count) => `${count} matches`,
    confirmHeardLabel: (name) => `Heard: ${name}`,
    confirmFromVoice: 'Voice match',
    confirmNewBalanceAfter: 'New balance (after save)',
    confirmSaveBtn: 'Confirm & Save',
    confirmSpeakAgainBtn: 'Speak again',
    voiceMicUnavailableSub: 'Mic unavailable — tap below to fill sample',
    voiceRecordedPill: 'Voice recorded',
    voiceSpokenSentenceLabel: 'Spoken sentence:',
  },
};
