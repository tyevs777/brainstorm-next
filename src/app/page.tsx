import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden">
      {/* Animated gradient orbs */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute w-96 h-96 rounded-full opacity-20 animate-pulse-slow"
          style={{
            background: "radial-gradient(circle, #7c6fff 0%, transparent 70%)",
            top: "20%", left: "30%",
            transform: "translate(-50%,-50%)",
          }}
        />
        <div
          className="absolute w-64 h-64 rounded-full opacity-15 animate-float"
          style={{
            background: "radial-gradient(circle, #ff6fb0 0%, transparent 70%)",
            top: "60%", right: "25%",
          }}
        />
        <div
          className="absolute w-48 h-48 rounded-full opacity-10 animate-pulse-slow"
          style={{
            background: "radial-gradient(circle, #6fffd4 0%, transparent 70%)",
            bottom: "20%", left: "20%",
          }}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-8 text-center px-6">
        <div className="text-6xl animate-float">🧠</div>

        <h1 className="text-5xl font-black tracking-tight glow-text">
          BrainStorm
        </h1>

        <p className="text-lg text-[#8888aa] max-w-sm leading-relaxed">
          Answer a few questions. Watch your idea bloom into a living map.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-xs">
          <Link
            href="/grill"
            className="flex-1 py-3 px-6 rounded-xl font-semibold text-white text-center transition-all"
            style={{
              background: "linear-gradient(135deg, #7c6fff, #ff6fb0)",
              boxShadow: "0 0 30px rgba(124,111,255,0.4)",
            }}
          >
            Start Building →
          </Link>

          <Link
            href="/library"
            className="flex-1 py-3 px-6 rounded-xl font-semibold text-center transition-all border"
            style={{ borderColor: "#2a2a4a", background: "#11112a", color: "#a0a0cc" }}
          >
            🧠 My Brains
          </Link>
        </div>

        <Link href="/login" className="text-sm text-[#555577] hover:text-[#8888aa] transition-colors">
          Sign in to save your brainstorms →
        </Link>
      </div>
    </main>
  );
}
