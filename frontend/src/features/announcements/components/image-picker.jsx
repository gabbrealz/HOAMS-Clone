import { useRef } from "react";
import { MAX_IMAGES } from "../constants.js";
import { ImageIcon, XIcon } from "./icons";

// Choose up to MAX_IMAGES JPG / PNG files. Every image, current or new, has its own remove
// button. "Restore" brings back current images that were taken out before saving.
// `form` is the result of useAnnouncementForm().
export default function ImagePicker({ form, variant = "compact" }) {
  const {
    existingItems,
    previews,
    files,
    removed,
    removeExisting,
    restoreExisting,
    addFiles,
    removeFile,
    errors,
  } = form;
  const inputRef = useRef(null);
  const banner = variant === "banner";

  const all = [
    ...existingItems.map((x, n) => ({
      src: x.src,
      current: true,
      index: x.i,
      name: `current image ${n + 1}`,
    })),
    ...previews.map((src, i) => ({ src, current: false, index: i, name: files[i]?.name ?? "image" })),
  ];
  const full = all.length >= MAX_IMAGES;
  const openPicker = () => inputRef.current?.click();

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <span
          id="ann-images-label"
          className={banner ? "sr-only" : "text-sm font-medium text-[#1A1A2E]"}
        >
          Images
        </span>
        <span className="ml-auto text-xs text-gray-500">
          {all.length} of {MAX_IMAGES} added. JPG or PNG, 5 MB max each.
        </span>
      </div>

      <input
        ref={inputRef}
        id="ann-images"
        name="images"
        type="file"
        accept="image/jpeg,image/png"
        multiple
        tabIndex={-1}
        aria-labelledby="ann-images-label"
        className="sr-only"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = ""; // so the same file can be picked again
        }}
      />

      {banner && all.length === 0 ? (
        <button
          type="button"
          onClick={openPicker}
          className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-gray-300 bg-gray-50 text-sm text-gray-600 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:h-52 lg:h-60"
        >
          <ImageIcon />
          Add images
        </button>
      ) : (
        <>
          {banner && (
            <img
              src={all[0].src}
              alt=""
              className="h-40 w-full rounded-3xl object-cover sm:h-52 lg:h-60"
            />
          )}

          {all.length > 0 && (
            <ul className={"flex flex-wrap gap-2 " + (banner ? "mt-3" : "")}>
              {all.map((item, i) => (
                <li
                  key={`${item.current ? "current" : "new"}-${i}`}
                  className="relative h-16 w-24 overflow-hidden rounded-xl bg-gray-200 ring-1 ring-gray-200"
                >
                  <img src={item.src} alt="" className="h-full w-full object-cover" />
                  {item.current && (
                    <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[10px] text-white">
                      Current
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      item.current ? removeExisting(item.index) : removeFile(item.index)
                    }
                    aria-label={`Remove ${item.name}`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <XIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={openPicker}
            disabled={full}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-gray-300 px-4 py-1.5 text-sm font-medium text-[#1A1A2E] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ImageIcon />
            {all.length ? "Add more" : "Add images"}
          </button>
        </>
      )}

      {removed.length > 0 && (
        <button
          type="button"
          onClick={restoreExisting}
          className="mt-3 block rounded text-sm text-indigo-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          Restore {removed.length} removed {removed.length === 1 ? "image" : "images"}
        </button>
      )}

      {errors.images && (
        <p role="alert" className="mt-2 text-xs text-rose-700">
          {errors.images}
        </p>
      )}
    </div>
  );
}
