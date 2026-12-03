import StepIndicator from "./step-indicator.jsx";

export default function RegisterHeader({ current }) {
  return (
    <div className="mb-10 flex flex-col items-center text-center">
      <div className="mb-4 h-12 w-auto">
        <img
          src="/assets/logo_1.png"
          alt="HOAMS Logo"
          className="h-full w-auto object-contain"
        />
      </div>
      <h1 className="mb-6 text-3xl font-black tracking-tight text-[#1A1A2E]">
        Register Account
      </h1>
      <StepIndicator current={current} />
    </div>
  );
}
