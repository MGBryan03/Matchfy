import { cn } from "@/lib/utils";
import { classifyScore } from "@/services/matching";

interface MatchScoreProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

const sizes = {
  sm: { box: 56, stroke: 5, text: "text-sm", label: "text-[10px]" },
  md: { box: 92, stroke: 7, text: "text-xl", label: "text-xs" },
  lg: { box: 140, stroke: 9, text: "text-3xl", label: "text-sm" },
};

export function MatchScore({ score, size = "md", showLabel = true, className }: MatchScoreProps) {
  const cfg = sizes[size];
  const radius = (cfg.box - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className={cn("flex flex-col items-center gap-1.5", className)}>
      <div
        className="relative"
        style={{ width: cfg.box, height: cfg.box }}
        role="img"
        aria-label={`Compatibilidade de ${score}%: ${classifyScore(score)}`}
      >
        <svg width={cfg.box} height={cfg.box} className="-rotate-90">
          <circle
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={radius}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={cfg.stroke}
          />
          <circle
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={radius}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn("font-semibold tabular-nums", cfg.text)}>{score}%</span>
        </div>
      </div>
      {showLabel && (
        <span className={cn("font-medium text-muted-foreground", cfg.label)}>
          {classifyScore(score)}
        </span>
      )}
    </div>
  );
}
