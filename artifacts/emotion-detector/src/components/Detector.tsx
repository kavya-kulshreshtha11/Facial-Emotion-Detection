import React, { useState, useRef, useEffect, useCallback } from "react";
import { UploadCloud, Camera, RefreshCw, Loader2, X, AlertTriangle, BrainCircuit, Activity, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FaceResultCard } from "./FaceResultCard";
import type { EmotionDetectionResult } from "@workspace/api-client-react";

type Mode = "upload" | "webcam" | null;

const LIVE_INTERVAL_MS = 1500;

export function Detector() {
  const [mode, setMode] = useState<Mode>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<EmotionDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Webcam state
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Live detection state
  const [isLive, setIsLive] = useState(false);
  const [frameCount, setFrameCount] = useState(0);
  const liveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isAnalyzingRef = useRef(false);

  const startWebcam = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      });
      setStream(mediaStream);
      setCameraError(null);
    } catch (err: any) {
      setCameraError("Unable to access camera. Please allow camera permissions.");
    }
  };

  const stopWebcam = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
      setCameraReady(false);
    }
  }, [stream]);

  // Attach stream to video element when stream is ready
  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Start webcam when entering webcam mode
  useEffect(() => {
    if (mode === "webcam") {
      startWebcam();
    } else {
      stopLive();
      stopWebcam();
    }
  }, [mode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLive();
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !cameraReady || isAnalyzingRef.current) return;

    const video = videoRef.current;
    if (video.readyState < 2) return;

    const canvas = canvasRef.current || document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const base64Url = canvas.toDataURL("image/jpeg", 0.75);
    const base64Data = base64Url.split(",")[1];

    isAnalyzingRef.current = true;
    setIsAnalyzing(true);
    setError(null);

    try {
      const response = await fetch("/api/emotion/detect-base64", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64Data }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        const msg = err.message || "Analysis failed";
        // Don't surface "no face" as a blocking error in live mode — just clear result
        if (err.error === "no_face") {
          setResult(null);
          setError(null);
        } else {
          setError(msg);
        }
      } else {
        const data: EmotionDetectionResult = await response.json();
        setResult(data);
        setError(null);
        setFrameCount((c) => c + 1);
      }
    } catch {
      // Network error — silently skip this frame in live mode
    } finally {
      isAnalyzingRef.current = false;
      setIsAnalyzing(false);
    }
  }, [cameraReady]);

  const startLive = useCallback(() => {
    setIsLive(true);
    setFrameCount(0);
    setResult(null);
    setError(null);
    liveIntervalRef.current = setInterval(captureAndAnalyze, LIVE_INTERVAL_MS);
  }, [captureAndAnalyze]);

  const stopLive = useCallback(() => {
    setIsLive(false);
    if (liveIntervalRef.current) {
      clearInterval(liveIntervalRef.current);
      liveIntervalRef.current = null;
    }
  }, []);

  // Restart interval when captureAndAnalyze changes (i.e. cameraReady flips)
  useEffect(() => {
    if (isLive) {
      if (liveIntervalRef.current) clearInterval(liveIntervalRef.current);
      liveIntervalRef.current = setInterval(captureAndAnalyze, LIVE_INTERVAL_MS);
    }
  }, [captureAndAnalyze, isLive]);

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    const imageUrl = URL.createObjectURL(file);
    setSelectedImage(imageUrl);
    setIsAnalyzing(true);
    setError(null);
    setResult(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const response = await fetch("/api/emotion/detect", { method: "POST", body: formData });
      if (!response.ok) throw new Error("Analysis failed. Please try again.");
      setResult(await response.json());
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    stopLive();
    setMode(null);
    setSelectedImage(null);
    setResult(null);
    setError(null);
    setCameraReady(false);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Mode selection */}
      {!mode && (
        <div className="grid md:grid-cols-2 gap-6">
          <Card
            className="group relative overflow-hidden border-border bg-card/50 hover:bg-card hover:border-primary/50 transition-all cursor-pointer p-8 flex flex-col items-center justify-center text-center h-64 glow-cyan hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]"
            onClick={() => setMode("upload")}
          >
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <UploadCloud className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold mb-2">Upload Image</h3>
            <p className="text-sm text-muted-foreground font-mono">Select a photo from your device for analysis</p>
          </Card>

          <Card
            className="group relative overflow-hidden border-border bg-card/50 hover:bg-card hover:border-primary/50 transition-all cursor-pointer p-8 flex flex-col items-center justify-center text-center h-64 glow-cyan hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]"
            onClick={() => setMode("webcam")}
          >
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Camera className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold mb-2">Live Camera</h3>
            <p className="text-sm text-muted-foreground font-mono">Continuous real-time emotion detection</p>
          </Card>
        </div>
      )}

      {/* Active mode */}
      {mode && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold flex items-center gap-2">
              {mode === "upload" ? (
                <><UploadCloud className="w-5 h-5 text-primary" /> Upload Mode</>
              ) : (
                <><Camera className="w-5 h-5 text-primary" /> Live Camera</>
              )}
              {/* LIVE badge */}
              {mode === "webcam" && isLive && (
                <span className="flex items-center gap-1.5 ml-2 px-2 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-400 font-mono text-xs tracking-widest uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                  Live
                </span>
              )}
            </h2>
            <Button variant="outline" size="sm" onClick={reset} className="font-mono text-xs">
              <X className="w-4 h-4 mr-2" /> Change Mode
            </Button>
          </div>

          <div className="grid lg:grid-cols-[1fr_400px] gap-8">
            {/* Left: video / image */}
            <div className="flex flex-col gap-4">
              <div
                className={`relative rounded-xl overflow-hidden border bg-black/50 aspect-video flex items-center justify-center ${
                  mode === "webcam" && isLive ? "border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.15)]" : "border-border"
                }`}
              >
                {/* Upload mode: drop zone or image preview */}
                {mode === "upload" && !selectedImage && (
                  <label className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer hover:bg-primary/5 transition-colors">
                    <UploadCloud className="w-12 h-12 text-muted-foreground mb-4" />
                    <span className="font-mono text-sm">Click or drag image to upload</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); }}
                    />
                  </label>
                )}
                {mode === "upload" && selectedImage && (
                  <img src={selectedImage} alt="Selected" className="w-full h-full object-contain" />
                )}

                {/* Webcam mode: always show video, never replace it */}
                {mode === "webcam" && (
                  <>
                    {cameraError ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-destructive bg-destructive/10">
                        <AlertTriangle className="w-8 h-8 mb-2" />
                        <span className="font-mono text-sm text-center px-4">{cameraError}</span>
                      </div>
                    ) : (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                          onCanPlay={() => setCameraReady(true)}
                        />
                        {/* Hidden canvas for frame capture */}
                        <canvas ref={canvasRef} className="hidden" />

                        {/* Camera loading */}
                        {!cameraReady && (
                          <div className="absolute inset-0 bg-background/80 flex flex-col items-center justify-center">
                            <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                            <span className="font-mono text-xs text-muted-foreground tracking-widest uppercase">Initializing Camera...</span>
                          </div>
                        )}

                        {/* Live indicator overlay — subtle pulse ring in corner */}
                        {cameraReady && isLive && (
                          <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded px-2 py-1">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            <span className="font-mono text-xs text-red-400 tracking-widest">REC</span>
                          </div>
                        )}

                        {/* Scanning indicator */}
                        {isLive && isAnalyzing && (
                          <div className="absolute bottom-3 right-3 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded px-2 py-1">
                            <Loader2 className="w-3 h-3 text-primary animate-spin" />
                            <span className="font-mono text-xs text-primary tracking-widest">Scanning</span>
                          </div>
                        )}

                        {/* Frame counter */}
                        {isLive && frameCount > 0 && (
                          <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm rounded px-2 py-1">
                            <span className="font-mono text-xs text-muted-foreground">Frame {frameCount}</span>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Upload mode analyzing overlay */}
                {mode === "upload" && isAnalyzing && (
                  <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
                      <div className="w-10 h-10 rounded-full border-2 border-accent/20 border-b-accent animate-spin absolute top-3 left-3" style={{ animationDirection: "reverse" }} />
                    </div>
                    <span className="mt-4 font-mono text-sm text-primary animate-pulse tracking-widest uppercase">Analyzing...</span>
                  </div>
                )}
              </div>

              {/* Webcam controls */}
              {mode === "webcam" && !cameraError && cameraReady && (
                <div className="flex justify-center gap-3 mt-2">
                  {!isLive ? (
                    <Button
                      size="lg"
                      onClick={startLive}
                      className="font-mono font-bold tracking-widest min-w-[200px]"
                    >
                      <Activity className="w-4 h-4 mr-2" /> Start Live Detection
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      variant="destructive"
                      onClick={stopLive}
                      className="font-mono font-bold tracking-widest min-w-[200px]"
                    >
                      <Square className="w-4 h-4 mr-2" /> Stop Detection
                    </Button>
                  )}
                </div>
              )}

              {/* Upload controls */}
              {mode === "upload" && selectedImage && !isAnalyzing && (
                <div className="flex justify-center mt-2">
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => { setSelectedImage(null); setResult(null); setError(null); }}
                    className="font-mono tracking-widest min-w-[200px]"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" /> New Image
                  </Button>
                </div>
              )}
            </div>

            {/* Right: results */}
            <div className="flex flex-col gap-4">
              {error && (
                <Card className="p-4 border-destructive/50 bg-destructive/10 text-destructive flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="text-sm font-mono">{error}</div>
                </Card>
              )}

              {result && (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between pb-2 border-b border-border/50">
                    <div className="font-mono text-xs text-muted-foreground uppercase tracking-widest">
                      {isLive ? "Live Analysis" : "Analysis Complete"}
                    </div>
                    <div className="font-mono text-xs text-primary">{result.processing_time_ms.toFixed(0)}ms</div>
                  </div>

                  <div className="font-mono text-sm">
                    <span className="text-muted-foreground">Faces Detected: </span>
                    <span className="text-foreground font-bold">{result.face_count}</span>
                  </div>

                  {result.faces.length === 0 ? (
                    <Card className="p-8 border-border bg-card/50 text-center flex flex-col items-center justify-center h-48">
                      <AlertTriangle className="w-8 h-8 text-muted-foreground mb-3" />
                      <div className="font-mono text-sm text-muted-foreground">No faces detected.</div>
                    </Card>
                  ) : (
                    <div className="space-y-4 overflow-y-auto pr-1 max-h-[560px]">
                      {result.faces.map((face, idx) => (
                        <FaceResultCard key={idx} index={idx} face={face} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!result && !error && (
                <Card className="p-8 border-border bg-card/10 text-center flex flex-col items-center justify-center h-full min-h-[300px] opacity-50">
                  <BrainCircuit className="w-12 h-12 text-muted-foreground mb-4" />
                  <div className="font-mono text-sm text-muted-foreground max-w-[220px]">
                    {mode === "webcam"
                      ? isLive
                        ? "Scanning for faces..."
                        : "Press Start Live Detection to begin."
                      : "Awaiting image data for neural emotion mapping."}
                  </div>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
