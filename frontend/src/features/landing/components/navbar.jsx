import { useState } from "react";
import { Menu, X as CloseIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import SiteHeader from "./site-header.jsx";
import { useAuth } from "#contexts/AuthContext";
import { useLogout } from "#contexts/LogoutContext";
import { NAV_LINKS } from "../data/landing-content.js";

function DesktopNavLink({ link }) {
  const { href, label, children } = link;

  if (!children) {
    return (
      <a
        href={href}
        className="relative py-2 text-sm font-medium text-[#252A67] transition-colors hover:text-[#2E3192]"
      >
        {label}
      </a>
    );
  }

  return (
    <div className="group relative py-2">
      <a
        href={href}
        className="text-sm font-medium text-[#252A67] transition-colors hover:text-[#2E3192]"
      >
        {label}
      </a>

      <div className="invisible absolute left-0 top-full z-50 mt-2 w-56 rounded-lg border border-gray-200 bg-white p-1.5 opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100">
        {children.map((child) => (
          <a
            key={child.href}
            href={child.href}
            className="block rounded-md px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#2E3192]"
          >
            {child.label}
          </a>
        ))}
      </div>
    </div>
  );
}

function MobileNavLink({ link, onNavigate }) {
  return (
    <div>
      <a
        href={link.href}
        onClick={onNavigate}
        className="block py-2.5 text-sm font-medium text-gray-800"
      >
        {link.label}
      </a>

      {link.children?.map((child) => (
        <a
          key={child.href}
          href={child.href}
          onClick={onNavigate}
          className="block py-2 pl-4 text-sm text-gray-500"
        >
          {child.label}
        </a>
      ))}
    </div>
  );
}

export default function Navbar() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { logout } = useLogout();
  const [open, setOpen] = useState(false);

  const mobilePanel = (
    <div
      className={`border-t border-gray-100 bg-white md:hidden ${
        open ? "block" : "hidden"
      }`}
    >
      <div className="px-6 py-4">
        <nav className="flex flex-col">
          {NAV_LINKS.map((link) => (
            <MobileNavLink
              key={link.label}
              link={link}
              onNavigate={() => setOpen(false)}
            />
          ))}

          <button
            onClick={() => {
              setOpen(false);
              user ? logout() : navigate("/login");
            }}
            className="mt-3 w-full rounded-md bg-[#2E3192] px-5 py-3 text-sm font-semibold text-white"
          >
            {user ? "Logout" : "Login"}
          </button>
        </nav>
      </div>
    </div>
  );

  return (
    <SiteHeader
      logoImage="/assets/logo_1.png"
      below={mobilePanel}
    >
      <nav className="hidden items-center gap-7 md:flex">
        {NAV_LINKS.map((link) => (
          <DesktopNavLink key={link.label} link={link} />
        ))}

        <button
          onClick={() => (user ? logout() : navigate("/login"))}
          className="rounded-md bg-[#2E3192] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#25276F]"
        >
          {user ? "Logout" : "Login"}
        </button>
      </nav>

      <button
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? "Close menu" : "Open menu"}
        className="flex h-10 w-10 items-center justify-center rounded-md border border-gray-200 text-[#2E3192] md:hidden"
      >
        {open ? <CloseIcon size={21} /> : <Menu size={21} />}
      </button>
    </SiteHeader>
  );
}
