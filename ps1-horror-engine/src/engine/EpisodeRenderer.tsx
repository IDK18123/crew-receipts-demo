import React from 'react';
import {AbsoluteFill, Series} from 'remotion';
import {SceneAudio} from './audio/SceneAudio';
import {SceneRenderer} from './SceneRenderer';
import type {EpisodeSpec} from './types';

/** Plays an episode's scenes back to back on one timeline, plus an optional episode-wide audio bed. */
export const EpisodeRenderer: React.FC<{episode: EpisodeSpec}> = ({episode}) => {
  const total = episode.scenes.reduce((n, s) => n + s.durationInFrames, 0);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <Series>
        {episode.scenes.map((s) => (
          <Series.Sequence key={s.id} durationInFrames={s.durationInFrames}>
            <SceneRenderer spec={s} />
          </Series.Sequence>
        ))}
      </Series>
      <SceneAudio audio={episode.audio} dialogue={[]} durationInFrames={total} />
    </AbsoluteFill>
  );
};

export const episodeDuration = (e: EpisodeSpec) => e.scenes.reduce((n, s) => n + s.durationInFrames, 0);
