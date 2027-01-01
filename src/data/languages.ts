import type { LanguageOption } from '../types';

export const LANGUAGES: LanguageOption[] = [
  // Featured priority languages requested
  { code: 'en', name: 'English', native: 'English', region: 'Global', pinned: true },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', region: 'India', pinned: true },
  { code: 'mr', name: 'Marathi', native: 'मराठी', region: 'India', pinned: true },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', region: 'India', pinned: true },

  // Additional Indian & South Asian languages
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', region: 'India' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', region: 'India' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', region: 'India' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', region: 'India' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', region: 'India' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', region: 'India' },
  { code: 'ur', name: 'Urdu', native: 'اردو', region: 'South Asia', dir: 'rtl' },
  { code: 'ne', name: 'Nepali', native: 'नेपाली', region: 'South Asia' },

  // Global languages (36 total)
  { code: 'es', name: 'Spanish', native: 'Español', region: 'Global' },
  { code: 'fr', name: 'French', native: 'Français', region: 'Europe' },
  { code: 'de', name: 'German', native: 'Deutsch', region: 'Europe' },
  { code: 'pt', name: 'Portuguese', native: 'Português', region: 'Global' },
  { code: 'it', name: 'Italian', native: 'Italiano', region: 'Europe' },
  { code: 'nl', name: 'Dutch', native: 'Nederlands', region: 'Europe' },
  { code: 'ru', name: 'Russian', native: 'Русский', region: 'Europe' },
  { code: 'pl', name: 'Polish', native: 'Polski', region: 'Europe' },
  { code: 'uk', name: 'Ukrainian', native: 'Українська', region: 'Europe' },
  { code: 'cs', name: 'Czech', native: 'Čeština', region: 'Europe' },
  { code: 'sv', name: 'Swedish', native: 'Svenska', region: 'Europe' },
  { code: 'no', name: 'Norwegian', native: 'Norsk', region: 'Europe' },
  { code: 'da', name: 'Danish', native: 'Dansk', region: 'Europe' },
  { code: 'fi', name: 'Finnish', native: 'Suomi', region: 'Europe' },
  { code: 'el', name: 'Greek', native: 'Ελληνικά', region: 'Europe' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe', region: 'Europe' },
  { code: 'ar', name: 'Arabic', native: 'العربية', region: 'Global', dir: 'rtl' },
  { code: 'he', name: 'Hebrew', native: 'עברית', region: 'Middle East', dir: 'rtl' },
  { code: 'fa', name: 'Persian', native: 'فارسی', region: 'Middle East', dir: 'rtl' },
  { code: 'zh', name: 'Mandarin Chinese', native: '中文', region: 'East Asia' },
  { code: 'ja', name: 'Japanese', native: '日本語', region: 'East Asia' },
  { code: 'ko', name: 'Korean', native: '한국어', region: 'East Asia' },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt', region: 'Southeast Asia' },
  { code: 'th', name: 'Thai', native: 'ไทย', region: 'Southeast Asia' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', region: 'Southeast Asia' },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu', region: 'Southeast Asia' },
  { code: 'tl', name: 'Filipino', native: 'Tagalog', region: 'Southeast Asia' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili', region: 'Africa' },
];

export interface UiStrings {
  navRoutine: string;
  navCalendar: string;
  navActivity: string;
  navYoga: string;
  navHydration: string;
  navDiet: string;
  navMeditation: string;
  navWellness: string;
  addTask: string;
  todayFocus: string;
  routineSubtitle: string;
  calendarTitle: string;
  calendarSubtitle: string;
  activityTitle: string;
  activitySubtitle: string;
  yogaTitle: string;
  yogaSubtitle: string;
  hydrationTitle: string;
  hydrationSubtitle: string;
  dietTitle: string;
  dietSubtitle: string;
  meditationTitle: string;
  meditationSubtitle: string;
  wellnessTitle: string;
  wellnessSubtitle: string;
  switchToHaritha: string;
  switchToIaspfty: string;
  summaryLabel: string;
  mainResponseLabel: string;
  enhancementsLabel: string;
  followUpLabel: string;
  askPlaceholderIaspfty: string;
  askPlaceholderHaritha: string;
  askPlaceholderYobuddy: string;
  send: string;
  languageLabel: string;
  streakLabel: string;
  completedLabel: string;
  nextTaskLabel: string;
}

const DEFAULT_STRINGS: UiStrings = {
  navRoutine: 'Routine',
  navCalendar: 'Calendar',
  navActivity: 'Sports',
  navYoga: 'Yoga',
  navHydration: 'Hydrate & Sit',
  navDiet: 'Diet',
  navMeditation: 'Meditate',
  navWellness: 'Wellness',
  addTask: 'Add task',
  todayFocus: "Today's focus routine",
  routineSubtitle: 'Keep tasks in your exact order, set reminders, and build bright daily momentum.',
  calendarTitle: 'Calendar performance',
  calendarSubtitle: 'Daily, weekly, and monthly consistency with supportive streak tracking.',
  activityTitle: 'Walking, sports & outdoor maps',
  activitySubtitle: 'Track steps, GPS routes, calories, sports sessions, and your walking playlist.',
  yogaTitle: 'Guided yoga with Yobuddy',
  yogaSubtitle: 'Steady posture, mindful breath, and gentle flows tailored to how your body feels today.',
  hydrationTitle: 'Hydration & sitting alerts',
  hydrationSubtitle: 'Sip water on schedule and take refreshing stand-up stretch breaks all day.',
  dietTitle: 'Balanced diet & regulations',
  dietSubtitle: 'Track meals, gentle macro balance, and everyday nutrition rules — no crash dieting.',
  meditationTitle: 'Calm space with Haritha',
  meditationSubtitle: 'Slow breathing, gentle grounding, and quiet clarity whenever you need a reset.',
  wellnessTitle: 'Gentle weight & wellness tracker',
  wellnessSubtitle: 'Track progress over time with encouraging everyday habits — never pressure.',
  switchToHaritha: 'Switch to meditation',
  switchToIaspfty: 'Back to routine',
  summaryLabel: 'Summary',
  mainResponseLabel: 'Main response',
  enhancementsLabel: 'Enhancements',
  followUpLabel: 'Follow-up question',
  askPlaceholderIaspfty: 'Ask Iaspfty to add a task, reorder, or set a reminder…',
  askPlaceholderHaritha: 'Share how you feel or ask Haritha for calm guidance…',
  askPlaceholderYobuddy: 'Ask Yobuddy for a pose cue, stretch, or gentle yoga flow…',
  send: 'Send',
  languageLabel: 'Language',
  streakLabel: 'Day streak',
  completedLabel: 'Completed',
  nextTaskLabel: 'Up next',
};

const LOCALIZED_STRINGS: Record<string, Partial<UiStrings>> = {
  en: DEFAULT_STRINGS,
  hi: {
    navRoutine: 'दिनचर्या',
    navCalendar: 'कैलेंडर',
    navActivity: 'खेल और वॉक',
    navYoga: 'योग',
    navHydration: 'पानी और ब्रेक',
    navDiet: 'आहार',
    navMeditation: 'ध्यान',
    navWellness: 'स्वास्थ्य',
    addTask: 'कार्य जोड़ें',
    todayFocus: 'आज की दिनचर्या',
    routineSubtitle: 'कार्यों को अपने पसंदीदा क्रम में रखें, रिमाइंडर सेट करें और आगे बढ़ें।',
    calendarTitle: 'कैलेंडर प्रदर्शन',
    calendarSubtitle: 'दैनिक, साप्ताहिक और मासिक निरंतरता और आपकी स्ट्रीक।',
    activityTitle: 'पैदल चलना, खेल और मैप',
    activitySubtitle: 'कदम, जीपीएस रूट, कैलोरी, खेल सत्र और अपने वॉकिंग गाने ट्रैक करें।',
    yogaTitle: 'योबडी के साथ योग',
    yogaSubtitle: 'संतुलित आसन, शांत श्वास और सहज योग अभ्यास।',
    hydrationTitle: 'पानी और सिटिंग अलर्ट',
    hydrationSubtitle: 'समय पर पानी पिएं और बैठने के बीच स्ट्रेच ब्रेक लें।',
    dietTitle: 'संतुलित आहार और नियम',
    dietSubtitle: 'भोजन, कैलोरी और सुरक्षित दैनिक आहार नियम ट्रैक करें।',
    meditationTitle: 'हरिता के साथ शांत ध्यान',
    meditationSubtitle: 'धीमी श्वास, ग्राउंडिंग और मानसिक शांति के लिए एक शांत कोना।',
    wellnessTitle: 'वज़न और स्वास्थ्य ट्रैकर',
    wellnessSubtitle: 'बिना किसी दबाव के स्वस्थ आदतों के साथ अपनी प्रगति देखें।',
    switchToHaritha: 'ध्यान मोड शुरू करें',
    switchToIaspfty: 'दिनचर्या पर लौटें',
    summaryLabel: 'सारांश',
    mainResponseLabel: 'मुख्य उत्तर',
    enhancementsLabel: 'सुझाव और प्रेरणा',
    followUpLabel: 'अगला प्रश्न',
    askPlaceholderIaspfty: 'इस्पफ्टी से कार्य जोड़ने या रिमाइंडर के लिए कहें…',
    askPlaceholderHaritha: 'हरिता से शांत श्वास या ध्यान के बारे में पूछें…',
    askPlaceholderYobuddy: 'योबडी से आसन या हल्के योग प्रवाह के बारे में पूछें…',
    send: 'भेजें',
    languageLabel: 'भाषा',
    streakLabel: 'लगातार दिन',
    completedLabel: 'पूर्ण',
    nextTaskLabel: 'अगला कार्य',
  },
  mr: {
    navRoutine: 'दिनक्रम',
    navCalendar: 'कॅलेंडर',
    navActivity: 'खेळ व चालणे',
    navYoga: 'योग',
    navHydration: 'पाणी व ब्रेक',
    navDiet: 'आहार',
    navMeditation: 'ध्यान',
    navWellness: 'आरोग्य',
    addTask: 'काम जोडा',
    todayFocus: 'आजचा दिनक्रम',
    routineSubtitle: 'कामे तुमच्या पसंतीच्या क्रमात ठेवा, रिमाइंडर लावा आणि गती वाढवा.',
    calendarTitle: 'कॅलेंडर कामगिरी',
    calendarSubtitle: 'दैनंदिन, साप्ताहिक आणि मासिक सातत्य आणि तुमची स्ट्रीक.',
    activityTitle: 'चालणे, खेळ आणि नकाशा',
    activitySubtitle: 'पावले, अंतर, कॅलरी, खेळ आणि तुमची वॉकिंग गाणी ट्रॅक करा.',
    yogaTitle: 'योबडीसोबत योग',
    yogaSubtitle: 'संतुलित आसने, संथ श्वास आणि सोपा योग सराव.',
    hydrationTitle: 'पाणी व बसण्याचा अलर्ट',
    hydrationSubtitle: 'वेळेवर पाणी प्या आणि कामादरम्यान उभे राहून स्ट्रेच करा.',
    dietTitle: 'संतुलित आहार आणि नियम',
    dietSubtitle: 'जेवण, पोषण आणि दैनंदिन आहार नियम पाळा.',
    meditationTitle: 'हरितासोबत शांत ध्यान',
    meditationSubtitle: 'संथ श्वास, ग्राउंडिंग आणि मनःशांतीसाठी एक शांत जागा.',
    wellnessTitle: 'वजन आणि आरोग्य ट्रॅकर',
    wellnessSubtitle: 'कोणत्याही दबावाशिवाय चांगल्या सवयींसह तुमची प्रगती पाहा.',
    switchToHaritha: 'ध्यान मोड सुरू करा',
    switchToIaspfty: 'दिनक्रमाकडे परत',
    summaryLabel: 'सारांश',
    mainResponseLabel: 'मुख्य उत्तर',
    enhancementsLabel: 'उपयुक्त टिप्स',
    followUpLabel: 'पुढचा प्रश्न',
    askPlaceholderIaspfty: 'इस्पफ्टीला काम जोडायला किंवा रिमाइंडर लावायला सांगा…',
    askPlaceholderHaritha: 'हरितासोबत शांत श्वास किंवा ध्यान सुरू करा…',
    askPlaceholderYobuddy: 'योबडीला आसन किंवा सोप्या योग फ्लोबद्दल विचारा…',
    send: 'पाठवा',
    languageLabel: 'भाषा',
    streakLabel: 'सलग दिवस',
    completedLabel: 'पूर्ण',
    nextTaskLabel: 'पुढचे काम',
  },
  te: {
    navRoutine: 'దినచర్య',
    navCalendar: 'క్యాలెండర్',
    navActivity: 'క్రీడలు & నడక',
    navYoga: 'యోగా',
    navHydration: 'నీరు & విరామం',
    navDiet: 'ఆహారం',
    navMeditation: 'ధ్యానం',
    navWellness: 'ఆరోగ్యం',
    addTask: 'పని చేర్చు',
    todayFocus: 'నేటి దినచర్య',
    routineSubtitle: 'పనులను మీ క్రమంలో ఉంచుకోండి, రిమైండర్లు సెట్ చేసి ముందుకు సాగండి.',
    calendarTitle: 'క్యాలెండర్ పురోగతి',
    calendarSubtitle: 'రోజువారీ, వారపు మరియు నెలవారీ నిలకడను గమనించండి.',
    activityTitle: 'నడక, క్రీడలు & మ్యాప్',
    activitySubtitle: 'అడుగులు, దూరం, క్యాలరీలు, క్రీడలు మరియు మీ నడక పాటలను ట్రాక్ చేయండి.',
    yogaTitle: 'యోబడీతో యోగా',
    yogaSubtitle: 'స్థిరమైన భంగిమ, ప్రశాంత శ్వాస మరియు సున్నితమైన యోగా అభ్యాసం.',
    hydrationTitle: 'నీరు & కూర్చునే అలర్ట్‌లు',
    hydrationSubtitle: 'సమయానికి నీరు త్రాగండి మరియు కూర్చున్న మధ్యలో విరామం తీసుకోండి.',
    dietTitle: 'సమతుల్య ఆహారం & నియమాలు',
    dietSubtitle: 'భోజనం, క్యాలరీలు మరియు సురక్షిత ఆహార నియమాలను ట్రాక్ చేయండి.',
    meditationTitle: 'హరితతో ప్రశాంత ధ్యానం',
    meditationSubtitle: 'నిదానమైన శ్వాస, గ్రౌండింగ్ మరియు మనశ్శాంతి కోసం ప్రశాంత స్థలం.',
    wellnessTitle: 'బరువు మరియు ఆరోగ్య ట్రాకర్',
    wellnessSubtitle: 'ఒత్తిడి లేకుండా ఆరోగ్యకరమైన అలవాట్లతో మీ ప్రగతిని నమోదు చేయండి.',
    switchToHaritha: 'ధ్యాన మోడ్‌కు వెళ్లు',
    switchToIaspfty: 'దినచర్యకు తిరిగి వెళ్లు',
    summaryLabel: 'సారాంశం',
    mainResponseLabel: 'ప్రధాన సమాధానం',
    enhancementsLabel: 'సూచనలు మరియు ప్రోత్సాహం',
    followUpLabel: 'తదుపరి ప్రశ్న',
    askPlaceholderIaspfty: 'ఇస్పఫ్టీని పని చేర్చమని లేదా రిమైండర్ పెట్టమని అడగండి…',
    askPlaceholderHaritha: 'హరితతో ప్రశాంత శ్వాస లేదా ధ్యానం అడగండి…',
    askPlaceholderYobuddy: 'యోబడీని ఆసనాలు లేదా యోగా ఫ్లో గురించి అడగండి…',
    send: 'పంపు',
    languageLabel: 'భాష',
    streakLabel: 'వరుస రోజులు',
    completedLabel: 'పూర్తి',
    nextTaskLabel: 'తదుపరి పని',
  },
};

export function getLanguage(code: string): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function getUiStrings(code: string): UiStrings {
  const override = LOCALIZED_STRINGS[code];
  if (!override) return DEFAULT_STRINGS;
  return { ...DEFAULT_STRINGS, ...override };
}
