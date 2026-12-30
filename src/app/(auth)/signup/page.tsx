"use client";
import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) { setError(error.message); return; }
    setDone(true);
  }

  if (done) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center flex flex-col gap-4">
          <div className="text-5xl">📬</div>
          <h2 className="text-xl font-bold text-white">Check your email</h2>
          <p className="text-[#8888aa] text-sm max-w-xs">
            We sent a confirmation link to <strong className="text-white">{email}</strong>.
            Click it, then come back to sign in.
          </p>
          <Link href="/login" className="text-[#7c6fff] hover:underline text-sm">
            Go to sign in →
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm flex flex-col gap-6">
        <div className="text-center">
          <div className="text-4xl mb-3">🧠</div>
          <h1 className="text-2xl font-bold glow-text">Create account</h1>
          <p className="text-[#8888aa] text-sm mt-1">Save and share your brainstorms</p>
        </div>

        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-xl text-sm outline-none"
            style={{ background: "#11112a", border: "1px solid #2a2a4a", color: "#e8e8ff" }}
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className="w-full px-4 py-3 rounded-xl text-sm outline-none"
            style={{ background: "#11112a", border: "1px solid #2a2a4a", color: "#e8e8ff" }}
          />

          {error && (
            <p className="text-red-400 text-sm bg-red-900/20 px-3 py-2 rounded-lg">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl font-semibold text-white"
            style={{
              background: "linear-gradient(135deg, #7c6fff, #ff6fb0)",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "Creating account…" : "Sign Up Free"}
          </button>
        </form>

        <p className="text-center text-sm text-[#555577]">
          Have an account?{" "}
          <Link href="/login" className="text-[#7c6fff] hover:underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
