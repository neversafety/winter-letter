// Персональные настройки открытки.
// Здесь можно легко поменять код, имя, текст письма, подпись и фотографии.
window.LETTER_CONFIG = {
  pin: "2027",
  pinHeading: "Это письмо закрыто кодом",
  pinHint: "Какой год мы встречаем вместе",

  // Оставьте пустым "", если не нужно обращение по имени
  recipientName: "",
  dateStamp: "31 · 12 · 2026",
  envelopeSealLetter: "Н",
  envelopeHandwriting: "для тебя",
  envelopePostmarkTop: "ЗИМА · 2026",
  envelopePostmarkBottom: "ЛИЧНО",

  letterEyebrow: "лично для тебя",
  letterTitle: "Пока год не закончился",
  letterParagraphs: [
    "Привет.",
    "Я обычно отшучиваюсь, когда нужно сказать что-то серьёзное. Проще сменить тему, сослаться на дела или сказать «потом».",
    "Но сейчас я смотрю на наши зимние фотографии — ту, у ёлки, где было холодно, и вечернюю, с кофе, когда ты смеялась в камеру — и понимаю, что не хочу оставлять главное «на потом».",
    "Мне правда хорошо рядом с тобой. Не громко, не как в кино, а просто и по-настоящему спокойно. Когда даже в мороз не хочется торопиться домой, и любой обычный вечер вдруг запоминается надолго.",
    "Спасибо за этот год, за твою улыбку и за то, что ты есть.",
    "Я люблю тебя.",
    "Дальше — ещё кое-что."
  ],
  letterSignature: "— твой",
  letterActionLabel: "Открыть ответ",

  finaleCaptionTitle: "Я люблю тебя",
  finaleCaptionSubtitle: "на всех языках, которые знаю — и просто так",

  // Фотографии для финала (переключаются прямо под портретом)
  photos: [
    {
      id: "tree",
      label: "У ёлки",
      caption: "Зима у ёлки",
      src: "photos/photo-tree.jpg",
      fallbackKey: "tree",
      // Точка фокуса для кадрирования (0..1) — чтобы оба лица были точно в центре
      focusX: 0.50,
      focusY: 0.45,
      zoom: 1.0,
      contrast: 1.18,
      gamma: 0.84
    },
    {
      id: "evening",
      label: "Вечер с кофе",
      caption: "Вечерняя прогулка",
      src: "photos/photo-evening.jpg",
      fallbackKey: "evening",
      focusX: 0.48,
      focusY: 0.48,
      zoom: 1.02,
      contrast: 1.18,
      gamma: 0.84
    }
  ],

  // Фразы для 3D-галактики и типографического портрета
  phrases: [
    "Я тебя люблю",
    "Мен сені жақсы көремін",
    "I love you",
    "Je t'aime",
    "Te quiero",
    "Ti amo",
    "Ich liebe dich",
    "사랑해",
    "愛してる",
    "Seni seviyorum",
    "Mən səni sevirəm",
    "Мен сени сүйөм",
    "Eu te amo",
    "Te iubesc",
    "Kocham cię",
    "Miluji tě",
    "Jeg elsker dig",
    "Ik hou van jou",
    "Jag älskar dig",
    "Minä rakastan sinua",
    "Σ' αγαπώ",
    "أحبك",
    "მიყვარხარ",
    "Ես քեզ սիրում եմ",
    "Я тебе кохаю",
    "Я цябе кахаю",
    "Volim te",
    "Szeretlek",
    "Ma armastan sind",
    "Aš tave myliu",
    "Es tevi mīlu",
    "Ég elska þig",
    "Mahal kita",
    "Tôi yêu bạn",
    "ฉันรักคุณ",
    "我爱你"
  ]
};
