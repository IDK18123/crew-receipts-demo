import React from 'react';
import {Composition} from 'remotion';
import {EpisodeRenderer, episodeDuration} from './engine/EpisodeRenderer';
import {SceneRenderer} from './engine/SceneRenderer';
import type {EpisodeSpec, SceneSpec} from './engine/types';
import {episodes, scenes} from './scenes';
import {SHOWCASE_FPS, SHOWCASE_FRAMES, Showcase} from './productions/showcase-001-008/edit';

// Specs flagged `live` carry functions, which do not survive Remotion's prop serialisation: use the bundle's own object.
const liveScene = new Map(scenes.filter((s) => s.live).map((s) => [s.id, s]));
const liveEpisode = new Map(episodes.filter((e) => e.live).map((e) => [e.id, e]));
const SceneComp: React.FC<{spec: SceneSpec}> = ({spec}) => <SceneRenderer spec={liveScene.get(spec.id) ?? spec} />;
const EpisodeComp: React.FC<{episode: EpisodeSpec}> = ({episode}) => <EpisodeRenderer episode={liveEpisode.get(episode.id) ?? episode} />;

export const Root: React.FC = () => (
  <>
    {scenes.map((s) => (
      <Composition
        key={s.id}
        id={s.id}
        component={SceneComp as React.FC<any>}
        durationInFrames={s.durationInFrames}
        fps={s.outputFps ?? s.fps}
        width={s.width ?? 1080}
        height={s.height ?? 1920}
        defaultProps={{spec: s}}
      />
    ))}
    {episodes.map((e) => (
      <Composition
        key={e.id}
        id={e.id}
        component={EpisodeComp as React.FC<any>}
        durationInFrames={episodeDuration(e)}
        fps={e.fps}
        width={e.width ?? 1080}
        height={e.height ?? 1920}
        defaultProps={{episode: e}}
      />
    ))}
    <Composition id="LostPolygonShowcase" component={Showcase} durationInFrames={SHOWCASE_FRAMES} fps={SHOWCASE_FPS} width={1080} height={1920} />
  </>
);
