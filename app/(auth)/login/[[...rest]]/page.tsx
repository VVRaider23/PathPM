import { SignIn } from "@clerk/nextjs";

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">PathPM</h1>
        <p className="mt-1 text-sm text-gray-500">Your PM career navigator</p>
      </div>
      <SignIn
        fallbackRedirectUrl="/assess"
        appearance={{
          elements: {
            rootBox: "w-full max-w-sm",
            card: "shadow-sm border border-gray-200 rounded-2xl",
          },
        }}
      />
    </div>
  );
}
