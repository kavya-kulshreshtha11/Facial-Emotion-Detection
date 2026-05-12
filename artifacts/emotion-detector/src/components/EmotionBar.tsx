import React, { useEffect, useState } from "react";

interface EmotionBarProps {
  name: string;
  score: number;
  color: string;
}

export function EmotionBar({ name, score, color }: EmotionBarProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    // Slight delay for stagger effect
    const timer = setTimeout(() => {
      setAnimatedScore(score);
    }, 100);
    return () => clearTimeout(timer);
  }, [score]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between items-center text-xs font-mono">
        <span className="uppercase tracking-wider text-muted-foreground">{name}</span>
        <span style={{ color }}>{score.toFixed(1)}%</span>
      </div>
      <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
        <div 
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ 
            width: `${animatedScore}%`, 
            backgroundColor: color,
            boxShadow: `0 0 10px ${color}80` 
          }}
        />
      </div>
    </div>
  );
}
