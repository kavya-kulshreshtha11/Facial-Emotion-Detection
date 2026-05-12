import React from "react";
import type { FaceResult } from "@workspace/api-client-react";
import { EmotionBar } from "./EmotionBar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Target } from "lucide-react";

interface FaceResultCardProps {
  face: FaceResult;
  index: number;
}

const emotionColors: Record<string, string> = {
  happy: "hsl(48, 96%, 53%)", // gold/yellow
  sad: "hsl(221, 83%, 53%)", // blue
  angry: "hsl(348, 83%, 47%)", // red
  fear: "hsl(271, 91%, 65%)", // purple
  surprise: "hsl(24, 95%, 53%)", // orange
  disgust: "hsl(142, 71%, 45%)", // green
  neutral: "hsl(215, 14%, 65%)", // gray
};

export function FaceResultCard({ face, index }: FaceResultCardProps) {
  // Sort emotions by score descending
  const sortedEmotions = Object.entries(face.emotion_scores)
    .sort(([, a], [, b]) => (b as number) - (a as number))
    .map(([name, score]) => ({ name, score: score as number }));

  const dominantColor = emotionColors[face.dominant_emotion] || emotionColors.neutral;

  return (
    <Card className="overflow-hidden border-border bg-card">
      <div 
        className="p-3 border-b border-border/50 flex items-center justify-between"
        style={{ borderBottomColor: `${dominantColor}40` }}
      >
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-muted-foreground" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">Subject {index + 1}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">Confidence: {face.confidence.toFixed(1)}%</span>
        </div>
      </div>
      
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Dominant State</span>
          <Badge 
            variant="outline" 
            className="font-mono font-bold uppercase tracking-widest px-3 py-1"
            style={{ 
              color: dominantColor, 
              borderColor: `${dominantColor}50`,
              backgroundColor: `${dominantColor}10`
            }}
          >
            {face.dominant_emotion}
          </Badge>
        </div>

        <div className="space-y-3">
          {sortedEmotions.map((emotion) => (
            <EmotionBar 
              key={emotion.name} 
              name={emotion.name} 
              score={emotion.score} 
              color={emotionColors[emotion.name] || emotionColors.neutral} 
            />
          ))}
        </div>
      </div>
    </Card>
  );
}
