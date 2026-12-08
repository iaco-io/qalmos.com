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

const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
const candidates = [...new Set([...preferred, FALLBACK])];
const failed = new Set<string>();

// errors that mean "this language doesn't work here" (safari uses service-not-allowed)
const LANGUAGE_ERRORS = new Set(['language-not-supported', 'service-not-allowed']);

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

async function pickLanguage(): Promise<string | null> {
  const untried = candidates.filter((candidate) => !failed.has(candidate));
  if (Local) {
    for (const candidate of untried) {
      if ((await Local.available!(local(candidate))) !== 'unavailable') return candidate;
    }
    return null;
  }
  return Cloud ? (untried[0] ?? null) : null;
}

export async function canDictate(): Promise<boolean> {
  return (await pickLanguage()) !== null;
}

export type Dictation = { stop(): void };

export async function dictate(
  onText: (text: string) => void,
  onEnd: (error?: string) => void,
  onLog: (message: string) => void
): Promise<Dictation | null> {
  let current: Recognition | null = null;
  let stopped = false;

  async function run(retrying: boolean): Promise<boolean> {
    const lang = await pickLanguage();
    let recognition: Recognition;

    if (lang && Local) {
      const ready =
        (await Local.available!(local(lang))) === 'available' || (await Local.install!(local(lang)));
      if (!ready) failed.add(lang);
      if (!ready) return run(retrying);
      recognition = new Local();
      recognition.processLocally = true;
    } else if (lang && Cloud) {
      recognition = new Cloud();
    } else {
      onEnd('no-language');
      return false;
    }

    let done = false;
    const finish = (error?: string) => {
      if (done) return;
      done = true;
      onEnd(error);
    };

    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      onText(Array.from(results, (result) => result[0].transcript).join(''));
    };
    recognition.onend = () => {
      onLog('end');
      finish();
    };
    recognition.onerror = ({ error }) => {
      onLog(`error: ${error}`);
      if (LANGUAGE_ERRORS.has(error) && !stopped) {
        failed.add(lang);
        done = true;
        run(true);
        return;
      }
      finish(retrying ? 'try again' : error);
    };
    recognition.onstart = () => onLog('start');
    recognition.onaudiostart = () => onLog('audio start');
    recognition.onspeechstart = () => onLog('speech start');
    onLog(`${Local ? 'on-device' : 'cloud'} · ${lang}`);
    recognition.start();
    current = recognition;
    return true;
  }

  if (!(await run(false))) return null;

  return {
    stop() {
      stopped = true;
      current?.stop();
    }
  };
}
