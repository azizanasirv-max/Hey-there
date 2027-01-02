import React from "react";
import { CalculateMetadataFunction, Composition } from "remotion";
import { ScriptProps, ScriptVideo } from "./Video";

const DEFAULT_PROPS: ScriptProps = {
  scenes: [
    { text: "Prompt in. Video out.", seconds: 3, color: "#3b5bdb" },
    { text: "Built with GitHub Actions", seconds: 3, color: "#c2255c" },
  ],
};

const calcMetadata: CalculateMetadataFunction<ScriptProps> = ({ props }) => ({
  durationInFrames: Math.max(30, props.scenes.reduce((n, s) => n + Math.round((s.seconds ?? 3) * 30), 0))
});

export const Root: React.FC = () => (
  <Composition id="Script" component={ScriptVideo} defaultProps={DEFAULT_PROPS} calculateMetadata={calcMetadata} durationInFrames={180} fps={30} width={1080} height={1920} />
);
