// components/AboutUs.jsx (Landing Page Teaser)
import { Link } from "react-router-dom"; // or use <a href="/about"> if not using react-router
import { ABOUT_CONTENT } from "../data/landing-content.js";

export default function AboutUs() {
  const { eyebrow, heading, intro, highlights, visionMission } = ABOUT_CONTENT;

  return (
    <section id="about" className="scroll-mt-20 border-b border-gray-100 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* Left: Concise Intro + Vision Preview + CTA */}
          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B69A00]">
              {eyebrow}
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#1A1A2E] sm:text-4xl">
              {heading}
            </h2>

            <p className="mt-4 text-base leading-7 text-gray-600">{intro}</p>

            <blockquote className="mt-6 border-l-2 border-[#B69A00] pl-4 text-sm italic leading-6 text-gray-700">
              “{visionMission.vision.text}”
            </blockquote>
          </div>

          {/* Right: 2x2 Key Village Stats */}
          <div className="lg:col-span-5">
            <div className="grid grid-cols-2 gap-4">
              {highlights.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-gray-200/80 bg-gray-50/50 p-6 transition-all duration-300 hover:border-[#B69A00]/50 hover:bg-white hover:shadow-sm"
                >
                  <div className="h-0.5 w-8 bg-[#B69A00]" />
                  <p className="mt-4 text-2xl font-bold tracking-tight text-[#1A1A2E] sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-medium uppercase tracking-wider text-gray-500">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}