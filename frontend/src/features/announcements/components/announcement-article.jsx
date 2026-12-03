import AnnouncementGallery from "./announcement-gallery";
import AnnouncementMeta from "./announcement-meta";
import { EyeIcon } from "./icons";
import Reactions from "./reactions";

// The reading view of one full announcement: banner, centered title and meta line, body,
// then the view count and the reactions.
//
// onToggleReaction is left out for people who can't react (signed-out visitors), which
// hides the reaction buttons. Remount it per announcement (key) so the gallery starts at
// the first photo.
export default function AnnouncementArticle({ announcement: a, onToggleReaction }) {
  return (
    <>
      <AnnouncementGallery images={a.imageUrls} title={a.title} />

      {/* Title + meta */}
      <header className="mt-6 text-center">
        <h2 className="text-2xl font-bold text-[#1A1A2E]">{a.title}</h2>
        <div className="mt-1">
          <AnnouncementMeta announcement={a} centered />
        </div>
      </header>

      {/* Body */}
      <div className="mx-auto mt-8 max-w-3xl space-y-5 leading-relaxed text-gray-700">
        {a.content.split(/\n{2,}/).map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </div>

      {/* Views + reactions */}
      <footer className="mx-auto mt-8 flex max-w-3xl items-center justify-between text-xs text-gray-500">
        <span className="flex items-center gap-2">
          <EyeIcon />
          {a.viewCount.toLocaleString("en-US")} Views
        </span>
        {onToggleReaction && <Reactions react={a.react} onToggle={onToggleReaction} />}
      </footer>
    </>
  );
}
