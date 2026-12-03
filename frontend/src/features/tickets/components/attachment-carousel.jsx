import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* Images the resident attached when submitting; prev/next, dots, click opens full size.
 * With no attachments, shows an empty rounded area. */
export default function AttachmentCarousel({ attachments }) {
  const [index, setIndex] = useState(0);
  const current = attachments[Math.min(index, attachments.length - 1)];
  const many = attachments.length > 1;

  const previous = () => setIndex((i) => (i === 0 ? attachments.length - 1 : i - 1));
  const next = () => setIndex((i) => (i === attachments.length - 1 ? 0 : i + 1));

  if (attachments.length === 0) {
    return (
      <div className="mx-auto flex min-h-[130px] w-[115px] min-w-[115px] items-center justify-center rounded-2xl bg-white p-3 text-center text-xs text-gray-400">
        No images attached
      </div>
    );
  }

  return (
    <div className="relative mx-auto min-h-[130px] w-full max-w-xs overflow-hidden rounded-2xl bg-white">
      <a href={current.url} target="_blank" rel="noreferrer" title="Open full size">
        <img
          src={current.url}
          alt={`Attachment ${index + 1} of ${attachments.length}`}
          className="mx-auto max-h-56 w-full object-contain"
        />
      </a>

      {many && (
        <>
          <button
            type="button"
            onClick={previous}
            aria-label="Previous image"
            className="absolute left-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-600 shadow-md transition hover:bg-white hover:text-[#2E3192]"
          >
            <ChevronLeft size={16} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next image"
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-600 shadow-md transition hover:bg-white hover:text-[#2E3192]"
          >
            <ChevronRight size={16} strokeWidth={2.5} />
          </button>
          <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-1.5">
            {attachments.map((attachment, i) => (
              <button
                key={attachment.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Go to image ${i + 1}`}
                aria-current={i === index ? "true" : "false"}
                className={`h-2 w-2 rounded-full transition ${i === index ? "bg-[#2E3192]" : "bg-gray-300 hover:bg-gray-400"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
