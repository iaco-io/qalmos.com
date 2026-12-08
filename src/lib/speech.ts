type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
type Options = { langs: string[]; processLocally: true };

type Result = ArrayLike<{ transcript: string }>;

export interface Recognition {
  lang: string;
  interimResults: boolean;
  processLocally: boolean;
  onresult: ((event: { results: ArrayLike<Result> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface RecognitionClass {
  new (): Recognition;
  prototype: object;
  available?(options: Options): Promise<Availability>;
  install?(options: Options): Promise<boolean>;
}

const browser = globalThis as {
  SpeechRecognition?: RecognitionClass;
  webkitSpeechRecognition?: RecognitionClass;
};

const FALLBACK = 'en-US';

// languages apple's speech recognition supports (base codes)
const APPLE = new Set([
  'ar', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'he', 'hi', 'hr', 'hu', 'id',
  'it', 'ja', 'ko', 'ms', 'nb', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'th', 'tr',
  'uk', 'vi', 'yue', 'zh'
]);

const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];

// on-device recognition, wherever the browser can guarantee it
const Local =
  browser.SpeechRecognition?.available &&
  browser.SpeechRecognition.install &&
  'processLocally' in browser.SpeechRecognition.prototype
    ? browser.SpeechRecognition
    : undefined;

// only on iphone, recognition may fall back to the cloud (apple's servers)
const Cloud = /iPhone/.test(navigator.userAgent)
  ? (browser.SpeechRecognition ?? browser.webkitSpeechRecognition)
  : undefined;

const local = (lang: string): Options => ({ langs: [lang], processLocally: true });

let lang: string | null = null;

async function pickLanguage(): Promise<string | null> {
  if (Local) {
    for (const candidate of [...preferred, FALLBACK]) {
      if ((await Local.available!(local(candidate))) !== 'unavailable') return candidate;
    }
    return null;
  }
  if (Cloud) {
    return preferred.find((candidate) => APPLE.has(candidate.split('-')[0])) ?? FALLBACK;
  }
  return null;
}

export async function canDictate(): Promise<boolean> {
  lang = await pickLanguage();
  return lang !== null;
}

export async function dictate(
  onText: (text: string) => void,
  onEnd: (error?: string) => void,
  onLog: (message: string) => void
) {
  if (!lang) return null;
  let recognition: Recognition;

  if (Local) {
    const ready =
      (await Local.available!(local(lang))) === 'available' || (await Local.install!(local(lang)));
    if (!ready) return null;
    recognition = new Local();
    recognition.processLocally = true;
  } else if (Cloud) {
    recognition = new Cloud();
  } else {
    return null;
  }

  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.onresult = ({ results }) => {
    onText(Array.from(results, (result) => result[0].transcript).join(''));
  };
  recognition.onend = () => {
    onLog('end');
    onEnd();
  };
  recognition.onerror = ({ error }) => {
    onLog(`error: ${error}`);
    onEnd(error);
  };
  recognition.onstart = () => onLog('start');
  recognition.onaudiostart = () => onLog('audio start');
  recognition.onspeechstart = () => onLog('speech start');
  onLog(`${Local ? 'on-device' : 'cloud'} · ${lang}`);
  recognition.start();
  return recognition;
}
