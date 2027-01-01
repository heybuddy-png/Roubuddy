const COMPLIMENTS_EN = [
  "Amazing work! You're building real momentum.",
  "Great job — your consistency is inspiring.",
  "You handled that perfectly. Proud of you!",
  "Beautiful progress. Keep shining.",
  "That took focus, and you nailed it.",
  "Look at you showing up for yourself today!",
  "Smooth finish! Every checked box strengthens your routine.",
  "Crisp execution. Your future self is grateful.",
  "Steady effort creates big changes — well done!",
  "You're finding a wonderful rhythm today.",
  "Love that follow-through! Keep that bright energy going.",
  "Another meaningful win locked in. Way to go!",
  "Your dedication really stands out right now.",
  "Cleanly done! Small steps add up fast.",
  "You turned intention into action — brilliant!",
  "That spark of discipline looks great on you.",
];

const COMPLIMENTS_HI = [
  "शानदार काम! आप बेहतरीन गति बना रहे हैं।",
  "बहुत बढ़िया — आपकी निरंतरता प्रेरणादायक है।",
  "आपने इसे बखूबी पूरा किया। आप पर गर्व है!",
  "खूबसूरत प्रगति। ऐसे ही चमकते रहें।",
  "आज आपने खुद के लिए समय निकाला — कमाल!",
  "हर पूरा काम आपकी दिनचर्या को और मजबूत बनाता है।",
];

const COMPLIMENTS_MR = [
  "उत्तम काम! तुम्ही खूप छान गती निर्माण करत आहात.",
  "खूप छान — तुमचे सातत्य प्रेरणादायी आहे.",
  "तुम्ही ते अगदी सहज पूर्ण केले. अभिमान वाटतो!",
  "सुंदर प्रगती. असेच पुढे जात राहा.",
  "तुमची शिस्त आणि फोकस खरोखर कौतुकास्पद आहे.",
];

const COMPLIMENTS_TE = [
  "అద్భుతం! మీరు నిజమైన వేగాన్ని అందుకుంటున్నారు.",
  "చాలా బాగుంది — మీ నిలకడ ఎంతో స్ఫూర్తిదాయకం.",
  "మీరు దాన్ని చక్కగా పూర్తి చేశారు. గర్వంగా ఉంది!",
  "అందమైన పురోగతి. ఇలాగే ముందుకు సాగండి.",
  "మీ క్రమశిక్షణ మరియు శ్రద్ధ చాలా బాగున్నాయి.",
];

const WELLNESS_COMPLIMENTS = [
  "Thank you for checking in with yourself today — consistency matters most.",
  "Every mindful check-in is a kind gift to your future health.",
  "Progress isn't always a straight line, and showing up is a real win.",
  "You're caring for your body with patience and balance. Well done!",
  "Wonderful awareness! Healthy habits grow one gentle day at a time.",
];

const ACTIVITY_COMPLIMENTS = [
  "Every step builds bright energy — way to keep moving today!",
  "Awesome movement! Your body loves that fresh momentum.",
  "Strong stride! Those active minutes really add up.",
  "Fantastic effort! You turned today into an active win.",
  "Look at that consistency on your feet — keep shining!",
  "Great session! Fresh air and movement power sharper focus.",
];

export function pickUniqueCompliment(
  used: string[],
  languageCode: string,
  kind: 'task' | 'wellness' | 'activity' = 'task'
): string {
  let pool = COMPLIMENTS_EN;
  if (kind === 'activity' && languageCode === 'en') {
    pool = ACTIVITY_COMPLIMENTS;
  } else if (kind === 'wellness' && languageCode === 'en') {
    pool = WELLNESS_COMPLIMENTS;
  } else if (languageCode === 'hi') {
    pool = COMPLIMENTS_HI;
  } else if (languageCode === 'mr') {
    pool = COMPLIMENTS_MR;
  } else if (languageCode === 'te') {
    pool = COMPLIMENTS_TE;
  }

  const unused = pool.filter((c) => !used.includes(c));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
