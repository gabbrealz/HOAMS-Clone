export default function SiteHeader({
  children,
  below,
  logoText = "MVA",
  logoImage,
}) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-[#2E3192]/20 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {logoImage ? (
          <img
            src={logoImage}
            alt="Logo"
            className="h-12 w-auto sm:h-14"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-md bg-[#F5D000]/10 text-[16px] text-[#1A1A2E]">
            {logoText}
          </div>
        )}
        {children}
      </div>
      {below}
    </header>
  );
}