interface Props {
  signals: EDNASignals;
  getClassColor: (c: string) => string;
}

const SIGNAL_LABELS: Record<string, string> = {
  timingDistribution: "TIMING",
  timingEntropy: "ENTROPY",
  autocorrelation: "AUTOCORR",
  naturalDrift: "DRIFT",
  pathCurvature: "CURVATURE",
  speedVariation: "SPEED",
  scrollBehavior: "SCROLL",
  deviceMotion: "GYRO",
  contactArea: "CONTACT",
  clickDuration: "CLICK",
  readingPauses: "PAUSES",
  interactionMap: "MAP",
  motionCharacter: "MOTION",
  corrections: "CORRECT",
  typingBursts: "BURSTS",
  eventRate: "RATE",
};

export default function SignalGrid({ signals }: Props) {
  const entries = Object.entries(signals);
  if (!entries.length) {
    return (
      <div className="font-mono text-xs text-muted-foreground text-center py-4">
        Collecting behavioral signals…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-1">
      {entries.map(([key, val]) => {
        const v = val as number;
        const hue = v > 0.6 ? 160 : v > 0.3 ? 45 : 0;
        const color = `hsl(${hue}, 80%, 50%)`;
        return (
          <div key={key} className="flex flex-col items-center gap-0.5 rounded bg-secondary/30 p-1.5">
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${v * 100}%`, backgroundColor: color }}
              />
            </div>
            <span className="font-mono text-[8px] text-muted-foreground uppercase tracking-wider">
              {SIGNAL_LABELS[key] || key}
            </span>
          </div>
        );
      })}
    </div>
  );
}
