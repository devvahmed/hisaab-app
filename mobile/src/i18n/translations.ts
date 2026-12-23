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
  },

  roman: {
    tabHome: 'Ghar',
    tabCustomers: 'Grahak',
    tabSettings: 'Settings',

    homeTitle: 'Home',
    greeting: 'Assalam-o-Alaikum, Rashid Bhai 👋',
    storeName: 'Rashid General Store',
    notificationsTitle: 'Notifications',
    notificationsEmpty: 'Koi naya notification nahi hai',
    profileTitle: 'Profile',

    totalBaqayaTitle: 'Kul Baqaya',
    totalReceivablesLabel: 'Majmooi Raqam Wasool Talab',
    customerCountLabel: (count) => `${count} Grahak`,
    todayDueLabel: 'Aaj Wasooli',
    lateDueLabel: 'Late Baqaya',

    dueTodaySectionTitle: 'Aaj Wasooli',
    receiptsCountLabel: (count) => `${count} Raseedein`,
    dueStatusSuffix: 'Wajib-ul-Ada',
    remindBtnLabel: 'Yaad Dehani',
    remindAlertTitle: 'Yaad Dehani',
    remindAlertMsg: (name) => `${name} ko WhatsApp yaad dehani bhej di gayi.`,

    overdueSectionTitle: 'Late Hain',
    overdueCountLabel: (count) => `${count} Late Accounts`,
    daysLateLabel: (count) => `${count} Din Late`,
    callBtnLabel: 'Taqaaza',
    callAlertTitle: 'Taqaaza Schedule',
    callAlertMsg: (name) => `${name} ko phone call ke liye schedule kiya gaya.`,

    catGrocery: 'Parchoon Khaata',
    catOilPulses: 'Tail aur Daalein',
    catWiring: 'Wiring Saaman',
    catFabric: 'Kapra Baqaya',
    catBikeRepair: 'Bike Marammat',

    voiceTipPrefix: 'Misaal ke tor par bolein: ',
    voiceTipExample: '"Tariq bhai 1500 rupay udhaar"',
    voiceTipSuffix: ' aur khaata khud darj ho jaye ga.',

    micButtonLabel: 'Bol Kar Likhein',
    micButtonSub: 'Awaaz se khaata khud darj karein',

    listeningTitle: 'Sun rahe hain...',
    detectedTitle: 'Shanakht shuda indiraaj:',
    detectedSample: '"Tariq bhai ko pandrah sau rupay udhaar saaman diya"',
    customerLabel: 'Grahak:',
    creditLabel: 'Udhaar:',
    confirmEntryBtn: 'Indiraaj Mehfooz Karein',
    entrySavedTitle: 'Indiraaj Mehfooz',
    entrySavedMsg: 'Tariq bhai ko Rs 1,500 ka naya udhaar khaate mein darj kar liya gaya hai.',

    // New Screens Roman
    customersSearchPlaceholder: 'Grahak ka naam ya phone search karein...',
    filterAll: 'Tamam',
    filterDueToday: 'Aaj Wasooli',
    filterOverdue: 'Late Baqaya',
    filterSettled: 'Ada Shuda',
    newCustomerBtn: 'Naya Grahak',
    addCustomerModalTitle: 'Naya Grahak Darj Karein',
    addCustomerSubtitle: 'Grahak ka naam aur number likhein ya bol kar add karein',
    speakToAddCustomerBtn: 'Bol Kar Grahak Banayein (Voice)',
    customerNameLabel: 'Grahak Ka Naam',
    customerPhoneLabel: 'Mobile / WhatsApp Number',
    customerCategoryLabel: 'Khaata Type (e.g. Parchoon, Kisht)',
    initialBalanceLabel: 'Shuru Ka Baqaya / Udhaar (Optional)',
    saveCustomerBtn: 'Grahak Mehfooz Karein',
    cancelBtn: 'Mansookh Karein',
    customerAddedSuccess: 'Naya grahak kamyabi se khaate mein add ho gaya!',
    quickFillVoiceSampleBtn: 'Voice Sample Se Auto-Fill Karein',

    customerDetailTitle: 'Grahak Ki Tafseel',
    phonePlanSubtitle: 'Mobile Phone Kisht Plan (5m)',
    whatsappReminderBtn: 'WhatsApp Yaad Dehani Bhejein',
    activeKhaataBadge: 'Active Khaata',
    totalDealLabel: 'Kul Sauda',
    advanceReceivedLabel: 'Advance Wasool',
    paidInstallmentsLabel: 'Ada Shuda Kistein',
    installmentsScheduleTitle: 'Kiston Ka Schedule',
    planDurationBadge: '5 Months Plan',
    legendPaid: 'Paid',
    legendDue: 'Due',
    legendOverdue: 'Late',
    legendUpcoming: 'Aainda',
    advancePaidTitle: 'Advance Paid',
    installmentNodeTitle: (num) => `Kisht ${num}`,
    finalInstallmentTitle: 'Aakhri Kisht',
    statusPaid: 'Ada Shuda',
    statusDue: 'Wajib-ul-Ada',
    statusUpcoming: 'Aainda',
    statusFinal: 'Final Kisht',
    recordPaymentCTA: 'Raqam Wasool Hui (Payment Mili)',
    voiceUpdateCTA: 'Awaaz Se Update Karein',

    voiceRecordingHeading: 'Boliye, main sun raha hoon...',
    voiceRecordingSubtitle: 'Bol kar khaata darj karein',
    audioDetectedPill: 'Awaaz mosool ho rahi hai',
    examplePromptHeading: 'Misaal ke tor par bolein:',
    examplePromptText: '“Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein”',
    smartEntryDescription: 'Grahak ka naam, raqam aur kistein khud darj ho jayeingi',
    doneBtnLabel: 'Recording Mukammal Karein',
    cancelBtnLabel: 'Mansookh Karein',
    secondsLabel: 'Sec',

    step2Badge: 'Marhala 2: Tasdeeq',
    confirmEntryHeading: 'Kya ye theek hai?',
    checkBreakdownSubtitle: 'Awaaz se tayar kardah tafseelat jaanchein',
    voiceBreakdownCardTitle: 'Smart Khaata Summary',
    itemLabel: 'Cheez / Saaman',
    totalAmountLabel: 'Kul Maliyat',
    advancePaidRowLabel: 'Advance Wasooli',
    cashReceivedPill: 'Naqd Wasool',
    installmentsPlanRowLabel: 'Baqaya Kistein',
    monthlyInstallmentSuffix: '/ Maahana Kisht',
    remainingBalanceLabel: 'Kul Baqaya',
    pleaseConfirmBadge: 'Barahe karam check karein',
    firstDueDateLabel: 'Pehli Kisht Ki Tareekh',
    firstDueDateValue: '1 Dec (Agla Mahina)',
    nextMonthBadge: 'Agla Mahina',
    updatedLedgerPreview: 'Naya Khaata Balance',
    newBalanceLabel: 'Naya Kul Udhaar:',
    confirmActionBtn: 'Tasdeeq Karein aur Likhein',
    recordAgainBtn: 'Dobara Bolein',
    encryptedBackUpStamp: '100% Encrypted & Backed up Cloud Khaata',
    entryConfirmedSuccess: 'Khaata kamyabi se darj ho gaya!',

    paymentMiliHeading: 'Payment Mili',
    paymentModeCash: 'Cash / Naqd',
    paymentModeDigital: 'EasyPaisa / JazzCash',
    amountReceivedLabel: 'Wasool Shuda Raqam',
    projectedBalanceNote: (amount) => `Baqaya reh jayega: ${amount}`,
    oneTapQuickAmountsLabel: 'Jaldi Chuniye (1-Tap)',
    fullInstallmentChip: 'Poori Kisht',
    fullBalanceChip: 'Poora Baqaya',
    halfInstallmentChip: 'Aadhi Raqam',
    sendReceiptToggle: 'Grahak ko WhatsApp ya SMS raseed bhejein',
    savePaymentBtn: 'Wasooli Mehfooz Karein',
    voiceHintRecord: 'Bolein: "Ali Raza se 3 hazar wasool hue"',
    paymentSavedSuccess: 'Payment kamyabi se save ho gayi!',

    settingsHeader: 'Settings & Profile',
    accountDetails: 'Dukaan Ki Tafseelat',
    storePhone: '+92 300 1234567',
    storeAddress: 'Shop #14, Main Market, Lahore',
    languageSectionTitle: 'App Ki Zuban Chuniye',
    notificationsToggleTitle: 'Automatic WhatsApp Reminders',
    voiceFeedbackToggle: 'Voice Feedback & Beep',
    backupSectionTitle: 'Data Backup & Export',
    backupNowBtn: 'Google Drive Par Backup Lein',
    appVersionLabel: 'Sbortix Khaata Version 1.0.0',
    accountSectionTitle: 'Account',
    logoutBtn: 'Logout Karein',

    // Unified Auth + Shop Setup (Roman Urdu)
    loginNewTitle: 'Naya Khaata Shuru Karein',
    loginNewSubtitle: 'Apni dukaan aur naam likh kar shuru karein',
    loginExistingTitle: 'Login Karein',
    loginExistingSubtitle: 'Apna mobile number likhein',
    phoneInputLabel: 'Mobile number',
    phoneInputPlaceholder: '300 1234567',
    shopNameLabel: 'Dukaan / Business ka naam',
    shopNamePlaceholder: 'Maslan: Bismillah Mobile Store',
    ownerNameLabel: 'Aapka naam',
    ownerNamePlaceholder: 'Maslan: Rashid Ahmed',
    cityLabel: 'Shehar',
    cityPlaceholder: 'Karachi',
    sendCodeBtn: 'Code bhejein',
    startBtn: 'Shuru karein',
    retrySaveBtn: 'Dobara koshish karein',
    existingAccountLink: 'Pehle se account hai? Login',
    createAccountLink: 'Naya account banayein',
    enterOtpPrompt: '4-digit code likhein',
    resendCountdown: (sec) => `Dobara bhejein (${sec}s)`,
    resendOtpBtn: 'Dobara bhejein',
    changeNumberBtn: 'Number badlein',
    invalidPhoneError: 'Sahih mobile number likhein',
    shopNameRequiredError: 'Dukaan ka naam likhein',
    ownerNameRequiredError: 'Aapka naam likhein',
    wrongOtpError: 'Code galat hai, dobara likhein',
    shopSaveError: 'Dukaan save nahi hui, dobara koshish karein',
    otpVerifiedNotice: 'Code tasdeeq ho gaya hai, dobara save karein',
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
  },
};
