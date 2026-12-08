export const FIRST_DAY = 6; // saturday
export const CARE_DAYS = new Set([6, 0]); // saturday, sunday

export const locale = navigator.language;

const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });

// 4 jan 2026 is a sunday, so 4 + day gives a date on that weekday
export const weekdayLetter = (day: number) => narrow.format(new Date(2026, 0, 4 + day)).toLowerCase();

// how many days a date is from the start of its week
export const weekIndex = (date: Date) => (date.getDay() - FIRST_DAY + 7) % 7;
