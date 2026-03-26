import { UserButton } from "@clerk/nextjs";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-10 bg-white border-b border-gray-100 px-4 h-14 flex items-center justify-between">
        <span className="font-bold text-gray-900 text-sm tracking-tight">PathPM</span>
        <UserButton />
      </header>
      <div className="pt-14">{children}</div>
    </>
  );
}
