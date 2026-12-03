import { usePageTitle } from "../../hooks/use-page-title.js";
import {
  Navbar,
  Hero,
  AboutUs,
  FacilitiesCarousel,
  RecentAnnouncements,
  Footer
} from "#features/landing";

export default function LandingPage() {
  usePageTitle("Home");

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-[#1A1A2E]">
      <Navbar />
      <main>
        <Hero />
        <AboutUs />
        <FacilitiesCarousel />
        <RecentAnnouncements />
      </main>
      <Footer />
    </div>
  );
}
