import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-brand-600" />
            <span className="text-xl font-bold">ScriptSync</span>
          </div>
          <Button asChild variant="outline">
            <Link href="/auth/login">Sign In</Link>
          </Button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="max-w-3xl text-center">
          <h1 className="text-5xl font-bold tracking-tight">
            Secure Script Management
            <br />
            <span className="text-brand-600">for Dubbing Studios</span>
          </h1>
          <p className="mt-6 text-lg text-gray-600">
            Multi-tenant SaaS platform for dubbing script preparation,
            translation review, and voice annotation. Protected video playback,
            real-time collaboration, TPN-grade audit logging.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/auth/login">Get Started</Link>
            </Button>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-8 text-left sm:grid-cols-3">
            <div className="rounded-lg border p-6">
              <div className="mb-3 text-2xl">🔒</div>
              <h3 className="font-semibold">TPN-grade Security</h3>
              <p className="mt-2 text-sm text-gray-600">
                DRM watermarking, signed URLs, audit logging for every content
                access. Built for studio-grade content protection.
              </p>
            </div>
            <div className="rounded-lg border p-6">
              <div className="mb-3 text-2xl">🎙️</div>
              <h3 className="font-semibold">In-browser Recording</h3>
              <p className="mt-2 text-sm text-gray-600">
                Web Audio API with AudioWorklet for studio-quality voice
                annotations. WebSocket streaming to server in real-time.
              </p>
            </div>
            <div className="rounded-lg border p-6">
              <div className="mb-3 text-2xl">🏢</div>
              <h3 className="font-semibold">Multi-tenant RBAC</h3>
              <p className="mt-2 text-sm text-gray-600">
                Company-level isolation with 5 roles: Admin, PM, Translator,
                Reviewer, Voice Director. JWT + middleware enforcement.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
