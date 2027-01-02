import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Opening } from "./opening/videos/piratas/PiratasShort";
import { Shot } from "./Shot";
import { SurvivalShort } from "./Survival";
import { DEFAULT_PROPS } from "./direction";

export const hookSchema = z.object({
  look: z.enum(["final", "v1", "survival"]),
  bodyTurn: z.number().min(0).max(1).step(0.01),
  lampX: z.number().min(-3).max(3).step(0.05),
  cameraAngle: z.number().min(-30).max(30).step(1),
});

const Hook: React.FC<z.infer<typeof hookSchema>> = (props) => {
  if (props.look === "survival") return <SurvivalShort />;
  return props.look === "v1" ? <Shot {...props} /> : <Opening bodyTurn={props.bodyTurn} />;
};

export const Root: React.FC = () => (
  <>
    <Composition id="Hook" component={Hook} schema={hookSchema}
      defaultProps={{ ...DEFAULT_PROPS, look: "survival" }}
      durationInFrames={240} fps={30} width={1080} height={1920} />
  </>
);
