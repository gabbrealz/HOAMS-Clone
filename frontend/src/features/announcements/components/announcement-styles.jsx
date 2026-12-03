// Page-switch and dialog animations (skipped for people who prefer reduced motion).
// Rendered once by each announcements page.
export default function AnnouncementStyles() {
  return (
    <style>{`
      @keyframes announceInNext {
        from { opacity: 0; transform: translateX(24px); }
        to   { opacity: 1; transform: none; }
      }
      @keyframes announceInPrev {
        from { opacity: 0; transform: translateX(-24px); }
        to   { opacity: 1; transform: none; }
      }
      .announce-enter-next { animation: announceInNext 300ms ease-out both; }
      .announce-enter-prev { animation: announceInPrev 300ms ease-out both; }
      @keyframes announceFade { from { opacity: 0; } to { opacity: 1; } }
      .announce-fade { animation: announceFade 200ms ease-out both; }
      @keyframes announcePop {
        from { opacity: 0; transform: translateY(12px) scale(0.98); }
        to   { opacity: 1; transform: none; }
      }
      .announce-pop { animation: announcePop 200ms ease-out both; }
      @media (prefers-reduced-motion: reduce) {
        .announce-enter-next, .announce-enter-prev, .announce-fade, .announce-pop { animation: none; }
      }
    `}</style>
  );
}
