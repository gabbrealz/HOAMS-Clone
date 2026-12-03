const parse = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// "Dec 2, 2026". Anything unreadable gives "".
export const formatShortDate = (value) => {
  const date = parse(value);
  return date
    ? date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";
};

// "Today, 9:14 AM", "Yesterday, 4:02 PM", otherwise "Nov 28, 2026, 9:14 AM".
export const formatActivityTime = (value) => {
  const date = parse(value);
  if (!date) return "";

  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  if (sameDay(date, now)) return `Today, ${time}`;
  if (sameDay(date, yesterday)) return `Yesterday, ${time}`;
  return `${formatShortDate(value)}, ${time}`;
};
