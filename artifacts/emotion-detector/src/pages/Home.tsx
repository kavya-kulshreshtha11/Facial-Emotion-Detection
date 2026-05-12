import React from "react";
import { Detector } from "@/components/Detector";
import { BrainCircuit } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-background text-foreground font-sans">
      <header className="w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center px-4 max-w-6xl mx-auto">
          <div className="flex items-center gap-2 font-mono font-bold text-xl tracking-tight text-primary glow-text">
            <BrainCircuit className="w-6 h-6" />
            <span>NEURO.VIS</span>
          </div>
          <div className="ml-auto text-xs font-mono text-muted-foreground uppercase tracking-widest hidden sm:block">
            System Online // Awaiting Input
          </div>
        </div>
      </header>

      <main className="flex-1 container max-w-6xl mx-auto p-4 md:p-6 lg:p-8 py-8">
        <div className="mb-8 space-y-2">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">Facial Emotion Analysis</h1>
          <p className="text-muted-foreground font-mono text-sm md:text-base max-w-2xl">
            Upload an image or connect your camera stream to map and quantify micro-expressions in real-time.
          </p>
        </div>

        <Detector />
      </main>
    </div>
  );
}
