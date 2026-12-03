import { useEffect, useRef } from "react";
import { FORM_STYLE } from "../constants.js";
import { useAnnouncementDetail } from "../hooks/use-announcement-detail.js";
import { useAnnouncementEditing } from "../hooks/use-announcement-editing.js";
import { useAnnouncementHistory } from "../hooks/use-announcement-history.js";
import AnnouncementArticle from "./announcement-article";
import AnnouncementDialogs from "./announcement-dialogs";
import AnnouncementEditor from "./announcement-editor";
import AnnouncementEllipsisMenu from "./announcement-ellipsis-menu";
import AnnouncementStyles from "./announcement-styles";
import BackButton from "./back-button";

function DetailSkeleton() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading announcement</span>
      <div className="mt-5 h-40 w-full rounded-3xl bg-gray-200 sm:h-52 lg:h-60" />
      <div className="mx-auto mt-6 h-6 w-2/3 rounded bg-gray-200" />
      <div className="mx-auto mt-3 h-4 w-1/3 rounded bg-gray-200" />
      <div className="mx-auto mt-8 max-w-3xl space-y-3">
        <div className="h-4 w-full rounded bg-gray-200" />
        <div className="h-4 w-full rounded bg-gray-200" />
        <div className="h-4 w-4/5 rounded bg-gray-200" />
      </div>
    </div>
  );
}

const outlineBtn =
  "mt-4 rounded-full border border-gray-800 px-5 py-2 text-sm text-gray-800 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

/* ---------------- Announcement details ----------------
 * The body of the announcement's own page (/announcements/:id): loads it, shows it, and adds
 * the actions menu: edit history for everyone, plus Edit and Delete for staff. It doesn't
 * know about layouts or routes; the page around it
 * decides those and passes what this needs.
 *
 *   id         the announcement to open
 *   canManage  show Edit / Delete (administrative staff and board members)
 *   signedIn   allow reacting. Signed-out visitors can read but not react.
 *   onBack     the Back button and the Escape key. Leave out to hide the button.
 *   onDeleted  called once the announcement has been deleted (the page leaves)
 *   onSignIn   when given, a "not found" for a signed-out visitor offers to sign in, since
 *              the announcement may just be above the public level
 */
export default function AnnouncementDetails({
  id,
  canManage = false,
  signedIn = false,
  onBack,
  onDeleted,
  onSignIn,
}) {
  const { status, data, notFound, retry, replace, toggleReaction } = useAnnouncementDetail(id);
  const editing = useAnnouncementEditing({ onUpdated: replace, onDeleted });
  const history = useAnnouncementHistory();
  const backRef = useRef(null);

  // Move focus into the page when it opens.
  useEffect(() => {
    backRef.current?.focus({ preventScroll: true });
  }, []);

  // FORM_STYLE "page": the editor takes the place of the announcement.
  if (editing.editor && FORM_STYLE === "page") {
    return (
      <>
        <AnnouncementEditor editing={editing} variant="page" />
        <AnnouncementStyles />
      </>
    );
  }

  return (
    <article
      className="announce-enter-next"
      onKeyDown={(e) => e.key === "Escape" && onBack?.()}
    >
      <div className="flex items-center justify-between gap-3">
        {onBack ? <BackButton ref={backRef} onClick={onBack} /> : <span />}

        {data && (
          <AnnouncementEllipsisMenu
            title={data.title}
            onViewHistory={() => history.open(data)}
            onEdit={canManage ? () => editing.startEdit(data.id, data) : undefined}
            onDelete={canManage ? () => editing.requestDelete(data) : undefined}
          />
        )}
      </div>

      {status === "loading" && <DetailSkeleton />}

      {status === "error" && notFound && (
        <div role="alert" className="py-12 text-center">
          <h2 className="text-lg font-bold text-[#1A1A2E]">Announcement not found</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-700">
            {signedIn || !onSignIn
              ? "It may have been removed, or it isn't available to you."
              : "It may have been removed, or it may only be open to signed-in residents."}
          </p>
          {!signedIn && onSignIn && (
            <button type="button" onClick={onSignIn} className={outlineBtn}>
              Sign in
            </button>
          )}
        </div>
      )}

      {status === "error" && !notFound && (
        <div role="alert" className="py-12 text-center">
          <p className="text-sm text-gray-700">
            We couldn't load this announcement. Please try again.
          </p>
          <button type="button" onClick={retry} className={outlineBtn}>
            Try again
          </button>
        </div>
      )}

      {data && (
        <AnnouncementArticle
          key={data.id}
          announcement={data}
          onToggleReaction={signedIn ? toggleReaction : undefined}
        />
      )}

      <AnnouncementDialogs editing={editing} history={history} />
      <AnnouncementStyles />
    </article>
  );
}
