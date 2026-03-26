export default function AnalyzeResumePage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="text-5xl mb-4">🚧</div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Coming soon</h1>
        <p className="text-gray-500 text-sm mb-8">
          AI-powered resume analysis is on its way. We&apos;ll review your resume against your target PM role,
          flag weak spots, and suggest rewrites — all tailored to your skill gaps and roadmap.
        </p>
        <a
          href="/dashboard/roadmap"
          className="inline-block bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors"
        >
          Review my roadmap again
        </a>
      </div>
    </div>
  );
}
