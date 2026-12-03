import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

// Reading-view banner, a 3:2 frame as wide as the text below it. Photos are shown whole
// (letterboxed), not cropped to fill it. One image shows as a plain banner; several get arrows,
// a counter and a thumbnail strip. Remounts per announcement (keyed by the article).
export default function AnnouncementGallery({ images, title }) {
  const [index, setIndex] = useState(0);
  const count = images.length;
  const go = (n) => setIndex((n + count) % count);

  if (count === 0) {
    return (
      <div
        className="mt-5 h-40 w-full rounded-3xl bg-gray-300 sm:h-52 lg:h-60"
        aria-hidden="true"
      />
    );
  }

  const arrow =
    "absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow transition-colors hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

  return (
    <div
      className="mx-auto mt-5 w-full max-w-4xl"
      role="group"
      aria-roledescription="carousel"
      aria-label={`${title} photos`}
      onKeyDown={(e) => {
        if (count < 2) return;
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
    >
      <div className="relative aspect-[4/2] overflow-hidden rounded-3xl bg-gray-200">
        <img
          key={index}
          src={images[index]}
          alt={`${title}, photo ${index + 1} of ${count}`}
          className="announce-fade absolute inset-0 h-full w-full object-contain"
        />

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous photo"
              className={`${arrow} left-3`}
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next photo"
              className={`${arrow} right-3`}
            >
              <ChevronRightIcon />
            </button>
            <span
              className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white"
              aria-live="polite"
            >
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-1">
          {images.map((src, i) => (
            <li key={i} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className={
                  "block h-14 w-20 overflow-hidden rounded-xl ring-2 transition focus:outline-none focus-visible:ring-indigo-500 " +
                  (i === index
                    ? "ring-indigo-600"
                    : "opacity-70 ring-transparent hover:opacity-100")
                }
              >
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
