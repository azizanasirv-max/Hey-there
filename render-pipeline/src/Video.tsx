import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";

export type Scene = { text: string; seconds?: number; color?: string };
export type ScriptProps = { scenes: Scene[] };

const FPS = 30;

const SceneCard: React.FC<{ text: string; color: string; frames: number }> = ({ text, color, frames }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [frames - 12, frames], [1, 0], { extrapolateLeft: "clamp" });
  const zoom = interpolate(frame, [0, frames], [1, 1.06], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${color}, #0b0b14)`, justifyContent: "center", alignItems: "center", padding: 80 }}>
      <div style={{ color: "#fff", fontFamily: "Arial, sans-serif", fontWeight: 800, fontSize: 84, lineHeight: 1.1, textAlign: "center", opacity: Math.min(fadeIn, fadeOut), transform: `scale(${zoom})` }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};

export const ScriptVideo: React.FC<ScriptProps> = ({ scenes }) => {
  let start = 0;
  return (
    <AbsoluteFill style={{ background: "#0b0b14" }}>
      {scenes.map((s, i) => {
        const frames = Math.round((s.seconds ?? 3) * FPS);
        const from = start;
        start += frames;
        return <Sequence key={i} from={from} durationInFrames={frames}><SceneCard text={s.text} color={s.color ?? "#3b5bdb"} frames={frames} /></Sequence>;
      })}
    </AbsoluteFill>
  );
};
