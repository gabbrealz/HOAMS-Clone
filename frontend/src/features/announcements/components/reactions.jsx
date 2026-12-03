import { HeartIcon, ThumbIcon } from "./icons";

// Colored thumbs-up / heart reactions.
// `react` is the API's value: "like", "love" or "" (one reaction per user).
// readOnly (list view): shows the state but can't be clicked. You have to open
// the announcement to react to it.
export default function Reactions({ react, onToggle, readOnly = false }) {
  const state = { like: react === "like", love: react === "love" };
  const base =
    "relative flex h-7 w-7 items-center justify-center rounded-full ring-2 ring-white transition-colors";
  const likeColor = state.like
    ? "bg-indigo-600 text-white"
    : "bg-indigo-100 text-indigo-600";
  const loveColor = state.love
    ? "bg-rose-500 text-white"
    : "bg-rose-100 text-rose-500";

  if (readOnly) {
    const mine = [state.like && "liked", state.love && "loved"].filter(Boolean);
    return (
      <div className="flex items-center" title="Open the announcement to react">
        <span className={`${base} ${likeColor}`} aria-hidden="true">
          <ThumbIcon filled={state.like} />
        </span>
        <span className={`${base} -ml-2 ${loveColor}`} aria-hidden="true">
          <HeartIcon filled={state.love} />
        </span>
        <span className="sr-only">
          {mine.length
            ? `You ${mine.join(" and ")} this announcement.`
            : "Open the announcement to react."}
        </span>
      </div>
    );
  }

  const focus =
    "focus:outline-none focus-visible:z-20 focus-visible:ring-indigo-500";
  return (
    <div className="flex items-center">
      <button
        type="button"
        onClick={() => onToggle("like")}
        aria-pressed={state.like}
        aria-label="Like"
        className={`${base} ${focus} ${likeColor} ${state.like ? "" : "hover:bg-indigo-200"}`}
      >
        <ThumbIcon filled={state.like} />
      </button>
      <button
        type="button"
        onClick={() => onToggle("love")}
        aria-pressed={state.love}
        aria-label="Love"
        className={`${base} -ml-2 ${focus} ${loveColor} ${state.love ? "" : "hover:bg-rose-200"}`}
      >
        <HeartIcon filled={state.love} />
      </button>
    </div>
  );
}
