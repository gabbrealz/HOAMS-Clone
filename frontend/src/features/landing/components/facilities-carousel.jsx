import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FACILITIES } from "../data/landing-content.js";

export default function FacilitiesCarousel() {
  const [itemsPerPage, setItemsPerPage] = useState(3);
  const [currentPage, setCurrentPage] = useState(0);
  const trackRef = useRef(null);

  useEffect(() => {
    const updateItemsPerPage = () => {
      if (window.innerWidth < 640) {
        setItemsPerPage(1);
      } else if (window.innerWidth < 1024) {
        setItemsPerPage(2);
      } else {
        setItemsPerPage(3);
      }
    };

    updateItemsPerPage();
    window.addEventListener("resize", updateItemsPerPage);

    return () => {
      window.removeEventListener("resize", updateItemsPerPage);
    };
  }, []);

  const totalPages = Math.ceil(FACILITIES.length / itemsPerPage);

  useEffect(() => {
    setCurrentPage((current) => Math.min(current, totalPages - 1));
  }, [totalPages]);

  const scrollToPage = (pageIndex) => {
    if (trackRef.current) {
      const firstCard = trackRef.current.querySelector('[data-carousel-card]');
      if (firstCard) {
        const gap = 20;
        const cardWidth = firstCard.offsetWidth + gap;
        const targetScrollLeft = pageIndex * cardWidth * itemsPerPage;
        trackRef.current.scrollTo({ left: targetScrollLeft, behavior: 'smooth' });
      }
    }
  };

  const nextPage = () => {
    const next = (currentPage + 1) % totalPages;
    setCurrentPage(next);
    scrollToPage(next);
  };

  const previousPage = () => {
    const prev = currentPage === 0 ? totalPages - 1 : currentPage - 1;
    setCurrentPage(prev);
    scrollToPage(prev);
  };

  const handleScroll = () => {
    if (trackRef.current) {
      const firstCard = trackRef.current.querySelector('[data-carousel-card]');
      if (firstCard) {
        const gap = 20;
        const cardWidth = firstCard.offsetWidth + gap;
        const scrollLeft = trackRef.current.scrollLeft;
        const pageWidth = cardWidth * itemsPerPage;
        const newIndex = Math.round(scrollLeft / pageWidth);
        if (newIndex !== currentPage && newIndex >= 0 && newIndex < totalPages) {
          setCurrentPage(newIndex);
        }
      }
    }
  };

  return (
    <section
      id="facilities-events"
      className="scroll-mt-20 border-y border-gray-100 bg-white"
    >
      <div className="mx-auto max-w-6xl px-6 py-20">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#4B4FC4]">
              Facilities & Events
            </p>

            <h2 className="mt-2 text-3xl font-bold text-[#1A1A2E]">
              Community Spaces
            </h2>

            <p className="mt-3 max-w-xl text-sm leading-6 text-gray-600">
              Explore the facilities and shared spaces available within the
              community.
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={previousPage}
              aria-label="Previous facilities"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-gray-200 bg-white text-[#2E3192] transition-colors hover:border-[#2E3192] hover:bg-[#2E3192] hover:text-white cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={nextPage}
              aria-label="Next facilities"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-gray-200 bg-white text-[#2E3192] transition-colors hover:border-[#2E3192] hover:bg-[#2E3192] hover:text-white cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div className="mt-10 overflow-hidden">
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="flex overflow-x-auto snap-x snap-mandatory gap-5 pb-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] scroll-smooth"
          >
            {FACILITIES.map((facility) => (
              <article
                key={facility.id}
                data-carousel-card
                className="w-full sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-13.33px)] flex-shrink-0 snap-start border border-gray-200 bg-white"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#E9EBF5]">
                  <img
                    src={facility.image}
                    alt={facility.name}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="p-5">
                  <h3 className="font-semibold text-[#1A1A2E]">
                    {facility.name}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {facility.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-6 flex justify-center gap-2">
          {Array.from({ length: totalPages }).map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setCurrentPage(index);
                scrollToPage(index);
              }}
              aria-label={`Go to facilities page ${index + 1}`}
              className={`h-1.5 transition-all cursor-pointer ${
                currentPage === index
                  ? "w-8 bg-[#2E3192]"
                  : "w-4 bg-gray-300 hover:bg-gray-400"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
