import { Link, useLocation, useNavigate } from "react-router-dom";
import { announcementPath } from "../utils.js";
import AnnouncementMeta from "./announcement-meta";
import Reactions from "./reactions";

// One announcement on the board. Clicking anywhere on the card opens it (links and buttons
// handle themselves). `actions` is extra controls for the top right corner
//
// The board's own address (search, sort, filter and page) goes along as `backTo`, so the
// Back button on the announcement returns to the same view.
export default function AnnouncementCard({ announcement: a, actions }) {
  const navigate = useNavigate();
  const location = useLocation();
  const to = announcementPath(a.id);
  const state = { backTo: `${location.pathname}${location.search}` };
  const cover = a.imageUrls[0];

  return (
    <li
      onClick={(e) => {
        if (!e.target.closest("a, button")) navigate(to, { state });
      }}
      className="flex cursor-pointer flex-col gap-4 sm:flex-row sm:gap-6"
    >
      {/* Image: only the first one is shown on the board */}
      {cover ? (
        <div className="relative h-48 w-full shrink-0 sm:h-44 sm:w-56">
          <img
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full rounded-3xl object-cover"
          />
          {a.imageUrls.length > 1 && (
            <span
              className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white"
              title={`${a.imageUrls.length} photos`}
            >
              +{a.imageUrls.length - 1}
              <span className="sr-only"> more photos</span>
            </span>
          )}
        </div>
      ) : (
        <div
          className="h-48 w-full shrink-0 rounded-3xl bg-gray-300 sm:h-44 sm:w-56"
          aria-hidden="true"
        />
      )}

      {/* Text */}
      <div className="min-w-0 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <AnnouncementMeta announcement={a} />
          </div>
          {/* Negative margins keep the 36px button from making the meta row taller */}
          {actions && <div className="-my-2 -mr-2 shrink-0">{actions}</div>}
        </div>

        <h3 className="mt-1 text-sm font-medium text-[#1A1A2E]">
          <Link
            to={to}
            state={state}
            className="rounded text-left text-[#1A1A2E] transition-colors hover:text-[#2E3192] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {a.title}
          </Link>
        </h3>

        <p className="h-full mt-1 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-gray-700">
          {a.contentSummary}
        </p>

        <div className="mt-3">
          <Reactions react={a.react} readOnly />
        </div>
      </div>
    </li>
  );
}
