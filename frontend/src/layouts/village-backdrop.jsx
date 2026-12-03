const VARIANTS = {
  hero: {
    gradient: "from-[#1F2266]/80 via-[#2E3192]/55 to-[#4B4FC4]/45",
    glowA: "-right-40 -top-40 h-[28rem] w-[28rem]",
    glowB: "-bottom-40 -left-40 h-[28rem] w-[28rem]",
  },
  auth: {
    gradient: "from-[#1F2266]/70 via-[#2E3192]/50 to-[#4B4FC4]/40",
    glowA: "-right-32 -top-32 h-96 w-96",
    glowB: "-bottom-32 -left-32 h-96 w-96",
  },
};

// Absolutely-positioned layers; the parent must be `relative overflow-hidden`.
export default function VillageBackdrop({ variant = "auth" }) {
  const v = VARIANTS[variant];

  return (
    <>
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center blur-sm"
        style={{ backgroundImage: "url('/assets/magallanes-village.jpg')" }}
      />
      <div className="absolute inset-0 bg-[#17184A]/70" />
      <div className={`absolute inset-0 bg-gradient-to-br ${v.gradient}`} />
      <div
        className={`pointer-events-none absolute rounded-full bg-[#F5D000]/10 blur-3xl ${v.glowA}`}
      />
      <div
        className={`pointer-events-none absolute rounded-full bg-white/5 blur-3xl ${v.glowB}`}
      />
    </>
  );
}
