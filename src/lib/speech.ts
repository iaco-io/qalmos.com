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

const lang = navigator.language;
const options: Options = { langs: [lang], processLocally: true };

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

export async function canDictate(): Promise<boolean> {
  if (Local) return (await Local.available!(options)) !== 'unavailable';
  return Cloud !== undefined;
}

export async function dictate(
  onText: (text: string) => void,
  onEnd: () => void,
  onLog: (message: string) => void
) {
  let recognition: Recognition;

  if (Local) {
    const ready =
      (await Local.available!(options)) === 'available' || (await Local.install!(options));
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
  recognition.onerror = ({ error }) => onLog(`error: ${error}`);
  recognition.onstart = () => onLog('start');
  recognition.onaudiostart = () => onLog('audio start');
  recognition.onspeechstart = () => onLog('speech start');
  onLog(`${Local ? 'on-device' : 'cloud'} · ${lang}`);
  recognition.start();
  return recognition;
}
