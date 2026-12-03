import { ArrowRight } from "lucide-react";
import {
  FEATURED_ANNOUNCEMENT,
  SIDE_ANNOUNCEMENTS,
} from "../data/landing-content.js";

export default function RecentAnnouncements() {
  return (
    <section
      id="announcements"
      className="scroll-mt-20 bg-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B69A00]">
              Community Updates
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#1A1A2E] sm:text-4xl">
              Recent Announcements
            </h2>
          </div>

          <button className="self-start text-sm font-semibold text-[#2E3192] hover:underline sm:self-auto">
            View All Announcements →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <article className="border border-gray-200 bg-white lg:col-span-2">
            <div className="aspect-[16/9] overflow-hidden bg-[#E9EBF5]">
              <img
                src={FEATURED_ANNOUNCEMENT.image}
                alt={FEATURED_ANNOUNCEMENT.title}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-5 sm:p-7">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#B69A00]">
                  {FEATURED_ANNOUNCEMENT.category}
                </span>

                <span className="text-xs text-gray-500">
                  {FEATURED_ANNOUNCEMENT.date} · {FEATURED_ANNOUNCEMENT.author}
                </span>
              </div>

              <h3 className="mt-3 text-xl font-bold leading-snug text-[#1A1A2E] sm:text-2xl">
                {FEATURED_ANNOUNCEMENT.title}
              </h3>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
                {FEATURED_ANNOUNCEMENT.description}
              </p>

              <button className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#2E3192] hover:underline">
                Read announcement
                <ArrowRight size={14} />
              </button>
            </div>
          </article>

          <div className="border-t border-gray-200">
            {SIDE_ANNOUNCEMENTS.map((item) => (
              <article
                key={item.id}
                className="group flex gap-3 border-b border-gray-200 py-4 sm:gap-4"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden bg-[#E9EBF5] sm:h-24 sm:w-24">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B69A00] sm:text-[11px]">
                    {item.category}
                  </p>

                  <h4 className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-[#1A1A2E] group-hover:text-[#2E3192]">
                    {item.title}
                  </h4>

                  <p className="mt-1.5 text-xs text-gray-500">
                    {item.date}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
