import React from 'react';
import {Composition} from 'remotion';
import {EpisodeRenderer, episodeDuration} from './engine/EpisodeRenderer';
import {SceneRenderer} from './engine/SceneRenderer';
import type {EpisodeSpec, SceneSpec} from './engine/types';
import {episodes, scenes} from './scenes';

const SceneComp: React.FC<{spec: SceneSpec}> = ({spec}) => <SceneRenderer spec={spec} />;
const EpisodeComp: React.FC<{episode: EpisodeSpec}> = ({episode}) => <EpisodeRenderer episode={episode} />;

export const Root: React.FC = () => (
  <>
    {scenes.map((s) => (
      <Composition
        key={s.id}
        id={s.id}
        component={SceneComp as React.FC<any>}
        durationInFrames={s.durationInFrames}
        fps={s.fps}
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
  </>
);
