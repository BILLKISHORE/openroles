import { AbsoluteFill, Composition, Sequence, useCurrentFrame } from "remotion";

import { ClipScene } from "./ClipScene";
import { EndCard } from "./EndCard";
import { Intro } from "./Intro";
import { PopupScene } from "./PopupScene";
import { Privacy } from "./Privacy";
import { Subtitles } from "./Subtitles";
import { HEIGHT, INK, SCOUT, WIDTH } from "./theme";
import timeline from "./timeline.json";

type Scene = (typeof timeline.scenes)[number];

function SceneBody({ scene, fadeIn }: { scene: Scene; fadeIn: boolean }) {
  if (scene.kind === "intro") return <Intro />;
  if (scene.kind === "privacy") return <Privacy />;
  if (scene.kind === "end") return <EndCard />;
  if (scene.kind === "popup") return <PopupScene rate={scene.rate} />;
  return <ClipScene label={scene.label ?? ""} color={scene.color ?? SCOUT} a={scene.a ?? 0} rate={scene.rate} speedNote={scene.speedNote} fadeIn={fadeIn} tags={scene.tags} />;
}

function Demo() {
  const frame = useCurrentFrame();
  const current = timeline.scenes.find((scene) => frame >= scene.from && frame < scene.from + scene.frames);
  return (
    <AbsoluteFill style={{ background: INK }}>
      {timeline.scenes.map((scene, index) => (
        <Sequence key={scene.id} from={scene.from} durationInFrames={scene.frames} name={scene.id}>
          <SceneBody scene={scene} fadeIn={timeline.scenes[index - 1]?.kind !== "clip"} />
        </Sequence>
      ))}
      <Subtitles accent={current?.color ?? SCOUT} />
    </AbsoluteFill>
  );
}

export function Root() {
  return <Composition id="Demo" component={Demo} durationInFrames={timeline.totalFrames} fps={timeline.fps} width={WIDTH} height={HEIGHT} />;
}
