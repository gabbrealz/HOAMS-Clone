import SocialIcons from "./social-icons.jsx";
import { FOOTER_LINKS } from "../data/landing-content.js";

export default function Footer() {
  return (
    <footer
      id="contact"
      className="scroll-mt-20 border-t border-[#20215E] bg-[#17184A] text-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <h2 className="text-xl font-bold">HOAMS</h2>

            <p className="mt-4 max-w-sm text-sm leading-6 text-gray-300">
              The Homeowners Association Management System of Magallanes
              Village Association. A centralized place for community
              information, announcements, and resident services.
            </p>

            <SocialIcons />
          </div>

          {FOOTER_LINKS.map((group) => (
            <div key={group.heading}>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-white">
                {group.heading}
              </h3>

              <div className="mt-4 space-y-3">
                {group.items.map((item) => (
                  <button
                    key={item}
                    className="block text-left text-sm text-gray-300 transition-colors hover:text-white"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-white/10 pt-6">
          <p className="text-xs leading-5 text-gray-400">
            © 2026 Magallanes Village Association. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
