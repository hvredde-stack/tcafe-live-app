// Every word the app itself says, in English and in Telugu. What the station
// sends, such as songs and names, stays as it is.
const telugu = {
  // The top of the screen
  Look: "రంగులు",
  Auto: "ఆటో",
  "Like the sky outside": "బయట ఆకాశం ఉన్నట్టే",
  Sunset: "సాయంత్రం",
  Midnight: "రాత్రి",
  "Chai Day": "పగలు",

  // What the radio does
  Loading: "వస్తోంది",
  "Tap to listen": "నొక్కి వినండి",
  Connecting: "కలుస్తోంది",
  "On Air": "ఆన్ ఎయిర్",
  Reconnecting: "మళ్ళీ కలుస్తోంది",
  "On hold": "ఆగి ఉంది",
  "Off air": "ఆఫ్ ఎయిర్",
  Offline: "నెట్ లేదు",
  Muted: "సౌండ్ ఆఫ్",
  "The station is off air.": "స్టేషన్ ఇప్పుడు ఆఫ్‌లో ఉంది.",
  "Short Station Break": "చిన్న బ్రేక్",
  "On the microphone": "మైక్ దగ్గర",
  Advertisement: "ప్రకటన",
  "Telugu Radio": "తెలుగు రేడియో",
  "with {host}": "{host}",
  "{count} listening with you": "మీతో పాటు {count} మంది వింటున్నారు",
  "Who’s listening?": "ఎవరు వింటున్నారు?",
  "Can’t reach the station. Retrying automatically.":
    "స్టేషన్ అందడం లేదు. మళ్ళీ ప్రయత్నిస్తున్నాం.",
  "The connection dropped. Trying again automatically.":
    "కనెక్షన్ తెగింది. మళ్ళీ కలుపుతున్నాం.",
  "The sound is on its way to the car, or a call or another app has it. The radio returns by itself.":
    "సౌండ్ కార్‌కి మారుతోంది, లేదా కాల్ గానీ వేరే యాప్ గానీ వాడుతోంది. రేడియో దానంతట అదే తిరిగి వస్తుంది.",
  "The radio starts by itself when the station returns.":
    "స్టేషన్ రాగానే రేడియో దానంతట అదే మొదలవుతుంది.",
  "Paused because the headphones were disconnected.":
    "హెడ్‌ఫోన్స్ తీసేయడంతో ఆగింది.",
  "Paused because a call or another app took over the sound.":
    "కాల్ గానీ వేరే యాప్ గానీ రావడంతో ఆగింది.",

  // Buttons
  "Listen Live": "లైవ్ వినండి",
  "Pause live radio": "రేడియో ఆపండి",
  "I like this song": "ఈ పాట నచ్చింది",
  "I don’t like this song": "ఈ పాట నచ్చలేదు",
  "I like this talk": "ఈ మాటలు నచ్చాయి",
  "I don’t like this talk": "ఈ మాటలు నచ్చలేదు",
  Volume: "సౌండ్",
  "Volume up": "సౌండ్ పెంచండి",
  Mute: "సౌండ్ ఆపండి",
  Unmute: "సౌండ్ పెట్టండి",
  "Song progress": "పాట ఎంత అయింది",
  "{time} played": "{time} అయింది",
  "Singing chai": "పాడే చాయ్",
  "Laughs and sends hearts": "నవ్వి, హార్ట్‌లు పంపుతుంది",
  "Shows a map of listeners": "వింటున్న ఊళ్ళ మ్యాప్ చూపిస్తుంది",
  Share: "షేర్",
  "Say something": "మాకు చెప్పండి",
  Talks: "కబుర్లు",
  Sleep: "నిద్ర",
  "Sleep & alarm": "నిద్ర, అలారం",
  Done: "సరే",
  Close: "మూసేయండి",

  // Your city
  "Your city": "మీ ఊరు",
  "Near you": "మీ దగ్గర",
  "Add your city": "మీ ఊరు చేర్చండి",
  "Shows what is saved": "ఏం దాచామో చూపిస్తుంది",
  "Explains what is saved first": "ముందు ఏం దాస్తామో చెప్తుంది",
  "Your phone did not share a place. You can allow it in the phone’s settings and try again.":
    "మీ ఫోన్ ఊరు చెప్పలేదు. ఫోన్ సెట్టింగ్స్‌లో ఒప్పుకుని మళ్ళీ ప్రయత్నించండి.",
  "The sky in the app looks like the sky over your city: its rain, snow, clouds and sunset. TCafe Live also counts your listening for that city, so we can plan shows for your area.":
    "మీ ఊళ్ళో వాన పడితే యాప్‌లో వాన, మంచు పడితే మంచు, పొద్దు గూకితే సాయంత్రం. మీ ఊళ్ళో ఎంతమంది వింటున్నారో కూడా లెక్కపెడతాం, మీ వైపు వాళ్ళకి నచ్చే షోలు చేయడానికి.",
  "{city} is saved. TCafe Live shows its weather here and counts your listening for that city.":
    "{city} దాచాం. అక్కడి వాతావరణం ఇక్కడ కనిపిస్తుంది, మీరు వినేది ఆ ఊరి లెక్కలోకి వస్తుంది.",
  "Your phone could not name your city yet, so you see only the weather. It tries again by itself.":
    "మీ ఫోన్ ఊరి పేరు ఇంకా చెప్పలేదు, అందుకే వాతావరణం మాత్రమే కనిపిస్తుంది. మళ్ళీ అదే అడుగుతుంది.",
  "If you remove it, your next listening is no longer counted for a city.":
    "తీసేస్తే, ఇకపై మీరు వినేది ఏ ఊరి లెక్కలోకీ రాదు.",
  "We save only the city, never your exact place, name or number. You can remove it at any time.":
    "ఊరు మాత్రమే దాస్తాం. మీ ఇంటి అడ్రస్, పేరు, నంబర్ ఏవీ దాచం. ఎప్పుడైనా తీసేయొచ్చు.",
  "Remove my city": "నా ఊరు తీసేయండి",
  "Finding your city…": "మీ ఊరు వెతుకుతోంది…",
  "Save my city": "నా ఊరు దాచండి",
  "Not now": "ఇప్పుడొద్దు",
  "Privacy policy": "ప్రైవసీ పాలసీ",

  // The map
  "Who’s listening": "ఎవరెవరు వింటున్నారు",
  "The map could not be loaded. Please try again later.":
    "మ్యాప్ రాలేదు. కాసేపాగి మళ్ళీ చూడండి.",
  "Last 24 hours: {places}": "గత 24 గంటల్లో: {places}",
  "Be the first on the map today. Press play and you light it up.":
    "ఈరోజు మ్యాప్‌లో మొదటి ఊరు మీదే అవ్వొచ్చు. ప్లే నొక్కండి, మీ ఊరు వెలుగుతుంది.",
  "Map of listeners.": "వింటున్న ఊళ్ళ మ్యాప్.",
  "Places are rough and never come from your phone’s location.":
    "ఊళ్ళు సుమారుగా చూపిస్తాం. దీనికి మీ ఫోన్ లొకేషన్ వాడం.",

  // Share
  "The picture could not be made. You can share the link.":
    "బొమ్మ తయారు కాలేదు. లింక్ పంపొచ్చు.",
  "Making your picture…": "బొమ్మ తయారవుతోంది…",
  "Share to your story": "మీ స్టోరీలో పెట్టండి",
  "Send a link instead": "లింక్ మాత్రమే పంపండి",
  "Listening to {title} on TCafe Live Telugu Radio! {link}":
    "TCafe Live తెలుగు రేడియోలో “{title}” వింటున్నాను! {link}",
  "I’m listening to": "నేను వింటున్నది",

  // Say something
  "Song request": "పాట కావాలి",
  Dedication: "డెడికేషన్",
  Feedback: "మీ అభిప్రాయం",
  "Which song would you like?": "ఏ పాట కావాలి?",
  "Which song, for whom, and why?": "ఏ పాట, ఎవరి కోసం, ఎందుకు?",
  "What do you love? What should change?": "ఏది నచ్చింది? ఏది మారాలి?",
  "Please write a few words first.": "ముందు కొన్ని మాటలు రాయండి.",
  "It was not sent. Please leave out links and try again.":
    "వెళ్ళలేదు. లింకులు లేకుండా మళ్ళీ పంపండి.",
  "Thank you! Your message reached TCafe Live.":
    "థాంక్యూ! మీ మెసేజ్ మాకు చేరింది.",
  "If it is picked, your phone tells you while the radio is playing.":
    "దాన్ని ఎంచుకుంటే, రేడియో ప్లే అవుతున్నప్పుడు మీ ఫోన్‌లో చెప్తాం.",
  "Your message": "మీ మెసేజ్",
  "Name (optional)": "పేరు (ఇష్టమైతే)",
  "City (optional)": "ఊరు (ఇష్టమైతే)",
  "Sending…": "వెళ్తోంది…",
  Send: "పంపండి",

  // Notifications
  "You’re on TCafe Live!": "TCafe Live లో మీ మాట!",
  "Your song request is on air. Listen now.":
    "మీరు అడిగిన పాట ఇప్పుడు వస్తోంది. వినండి.",
  "Your dedication is on air. Listen now.":
    "మీ డెడికేషన్ ఇప్పుడు వస్తోంది. వినండి.",
  "The team picked yours": "మీది ఎంచుకున్నాం",
  "Your song request was picked for the radio. Keep listening!":
    "మీరు అడిగిన పాట రేడియోలో వస్తుంది. వింటూ ఉండండి!",
  "Your dedication was picked for the radio. Keep listening!":
    "మీ డెడికేషన్ రేడియోలో వస్తుంది. వింటూ ఉండండి!",

  // What the phone tells about
  Notifications: "నోటిఫికేషన్లు",
  "All notifications": "అన్ని నోటిఫికేషన్లు",
  "The day’s first show, festivals and news":
    "రోజూ మొదటి షో, పండగలు, మా కబుర్లు",
  "At most one a day, and now and then news from us as well. Nothing between 10 PM and 6 AM.":
    "రోజుకి ఒక్కటే వస్తుంది, అప్పుడప్పుడు దానితో పాటు మా కబురు కూడా. రాత్రి 10 నుంచి ఉదయం 6 వరకు ఏమీ రాదు.",
  "Want to hear about one show or RJ only? Turn this off and choose.":
    "ఒక్క షో, లేదా ఒక్క ఆర్జే గురించే కావాలా? ఇది ఆఫ్ చేసి ఎంచుకోండి.",
  "The shows could not be loaded. Please try again later.":
    "షోల లిస్ట్ రాలేదు. కాసేపాగి మళ్ళీ చూడండి.",
  "Notifications start soon. What you choose is kept.":
    "నోటిఫికేషన్లు త్వరలో మొదలవుతాయి. మీరు ఎంచుకున్నవి గుర్తుంటాయి.",
  "There is no connection now. Your choice is kept and sent the next time you open the app.":
    "ఇప్పుడు నెట్ అందడం లేదు. మీరు ఎంచుకున్నది గుర్తుంటుంది, మళ్ళీ యాప్ తెరిచినప్పుడు మాకు చేరుతుంది.",
  "Your phone does not allow notifications from TCafe Live. You can change that in its settings.":
    "TCafe Live నోటిఫికేషన్లకి మీ ఫోన్ ఒప్పుకోవడం లేదు. ఫోన్ సెట్టింగ్స్‌లో మార్చొచ్చు.",
  "Your phone could not turn on notifications now. Please check the internet and try again.":
    "నోటిఫికేషన్లు ఇప్పుడు ఆన్ అవ్వలేదు. నెట్ ఉందేమో చూసి మళ్ళీ ప్రయత్నించండి.",
  "Open the phone’s settings": "ఫోన్ సెట్టింగ్స్ తెరవండి",
  "Festivals and special days": "పండగలు, ప్రత్యేక రోజులు",
  "Sankranti, Ugadi and days like these": "సంక్రాంతి, ఉగాది లాంటి రోజుల్లో",
  Shows: "షోలు",
  RJs: "ఆర్జేలు",
  "This phone: {code}": "ఈ ఫోన్ కోడ్: {code}",
  Sun: "ఆది",
  Mon: "సోమ",
  Tue: "మంగళ",
  Wed: "బుధ",
  Thu: "గురు",
  Fri: "శుక్ర",
  Sat: "శని",

  // The RJs' talks again
  "Hear the RJs again": "ఆర్జేల కబుర్లు మళ్ళీ వినండి",
  "Stories and jokes from the last week, without the songs. The live radio waits and comes back by itself.":
    "ఈ వారం ఆర్జేలు చెప్పిన కథలు, జోకులు, పాటలు లేకుండా. విన్నంతసేపు లైవ్ ఆగుతుంది, తర్వాత అదే తిరిగి వస్తుంది.",
  "The talks could not be loaded. Please try again later.":
    "కబుర్లు రాలేదు. కాసేపాగి మళ్ళీ చూడండి.",
  "No talks yet. New ones come every day.":
    "ఇంకా కబుర్లు లేవు. రోజూ కొత్తవి వస్తాయి.",
  "This talk could not be played.": "ఈ కబురు ప్లే కాలేదు.",
  "part {part}": "భాగం {part}",
  Today: "ఈరోజు",
  Yesterday: "నిన్న",
  "Hearing again": "మళ్ళీ వింటున్నారు",
  "Back to live": "లైవ్‌కి వెళ్ళండి",
  "Play {title}": "{title} వినండి",
  "Pause the talk": "కబురు ఆపండి",
  "Go on with the talk": "కబురు కొనసాగించండి",

  // Sleep and alarm
  "Sleep timer": "నిద్ర టైమర్",
  "Pause the radio in…": "ఎంతసేపటి తర్వాత రేడియో ఆగాలి?",
  "{count} min": "{count} నిమిషాలు",
  "Turn off": "ఆఫ్ చేయండి",
  "Wake up with TCafe": "టీకెఫేతో మేలుకోండి",
  "The radio starts softly at this time. Without internet your phone’s own alarm rings.":
    "ఈ టైమ్‌కి రేడియో మెల్లగా మొదలవుతుంది. నెట్ లేకపోతే మీ ఫోన్ అలారం మోగుతుంది.",
  "Your iPhone’s alarm rings at this time, also in silent mode. Press “Listen” on it and the radio starts.":
    "ఈ టైమ్‌కి మీ ఐఫోన్ అలారం మోగుతుంది, సైలెంట్‌లో ఉన్నా సరే. దాని మీద “వినండి” నొక్కితే రేడియో మొదలవుతుంది.",
  "The alarm needs iOS 26 or later. This iPhone has iOS {version}. Look in Settings, General, Software Update to see if there is a newer one for it.":
    "అలారానికి iOS 26 లేదా అంతకంటే కొత్తది కావాలి. ఈ ఐఫోన్‌లో iOS {version} ఉంది. Settings, General, Software Update లో కొత్తది ఉందేమో చూడండి.",
  "The phone did not take the alarm. Please try again.":
    "ఫోన్ అలారం తీసుకోలేదు. మళ్ళీ ప్రయత్నించండి.",
  Listen: "వినండి",
  Stop: "ఆపండి",
  "Every day": "రోజూ",
  "Mon–Fri": "సోమ–శుక్ర",
  Once: "ఒక్కసారి",
  "Set the alarm": "అలారం పెట్టండి",
  "Turn the alarm off": "అలారం తీసేయండి",
  "It rings {day} at {time}.": "{day} {time}కి మోగుతుంది.",
  today: "ఈరోజు",
  tomorrow: "రేపు",
  "on Monday": "సోమవారం",
  "Allow alarms for TCafe Live in the phone’s settings, then press again.":
    "ఫోన్ సెట్టింగ్స్‌లో TCafe Live కి అలారం పెట్టడానికి ఒప్పుకుని, మళ్ళీ నొక్కండి.",
  More: "పెంచండి",
  Less: "తగ్గించండి",
  Hour: "గంట",
  Minutes: "నిమిషాలు",
} as const;

export type Phrase = keyof typeof telugu;
export type Language = "te" | "en";

/** Telugu unless the listener chose English. */
export const languageNamed = (saved: string | null): Language =>
  saved === "en" ? "en" : "te";

type Values = Record<string, string | number>;

/** The words of one language; `{name}` in them is filled in. */
export const wordsFor =
  (language: Language) =>
  (phrase: Phrase, values: Values = {}) =>
    (language === "te" ? telugu[phrase] : phrase).replace(
      /\{(\w+)\}/g,
      (_, name: string) => String(values[name] ?? ""),
    );
export type Translate = ReturnType<typeof wordsFor>;

/** For words that may also be the station's own, such as a song's title. */
export const isPhrase = (text: string): text is Phrase =>
  Object.hasOwn(telugu, text);
