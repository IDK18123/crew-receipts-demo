import React from 'react';
import {Composition} from 'remotion';
import {SceneRenderer} from './engine/SceneRenderer';
import type {SceneSpec} from './engine/types';
import {scenes} from './scenes';

const SceneComp: React.FC<{spec: SceneSpec}> = ({spec}) => <SceneRenderer spec={spec} />;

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
  </>
);
