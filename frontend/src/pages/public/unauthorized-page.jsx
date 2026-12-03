import { usePageTitle } from "#hooks/use-page-title";

export default function UnauthorizedPage() {
  usePageTitle("Unauthorized");

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-[#1A1A2E]">
      You are unauthorized!
    </div>
  );
}