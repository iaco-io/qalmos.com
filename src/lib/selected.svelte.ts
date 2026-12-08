const now = new Date();

export const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

// the day the agenda is showing (ui state only, nothing is saved)
export const day = $state({ selected: today });

// how far an edge swipe has dragged towards the previous (-1) or next (1) day
export const edgeSwipe = $state({ progress: 0 });

export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function shiftDay(delta: number) {
  const { selected } = day;
  day.selected = new Date(selected.getFullYear(), selected.getMonth(), selected.getDate() + delta);
}

export function shiftMonth(delta: number) {
  const { selected } = day;
  const year = selected.getFullYear();
  const month = selected.getMonth() + delta;
  const lastDay = new Date(year, month + 1, 0).getDate();
  day.selected = new Date(year, month, Math.min(selected.getDate(), lastDay));
}
