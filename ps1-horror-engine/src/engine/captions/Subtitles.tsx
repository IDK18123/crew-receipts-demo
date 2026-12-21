import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {DialogueLine} from '../types';

/**
 * Survival-horror style subtitles. Positioned at ~68% height so they stay
 * clear of the Instagram Reels caption/UI area at the bottom of the frame.
 * Text types on over the first part of the line, like old game dialogue boxes.
 */
export const Subtitles: React.FC<{lines: DialogueLine[]; frame: number; typeOn?: number}> = ({lines, frame, typeOn = 0.35}) => {
  const line = lines.find((l) => l.subtitle !== false && frame >= l.start && frame <= l.end);
  if (!line) return null;
  const dur = Math.max(1, line.end - line.start);
  const p = Math.min(1, (frame - line.start) / (dur * typeOn));
  const shown = line.text.slice(0, Math.ceil(line.text.length * p));
  const italic = line.speaker === null;
  return (
    <AbsoluteFill style={{top: `${line.y ?? 66}%`, bottom: 'auto', alignItems: 'center'}}>
      <div
        style={{
          maxWidth: '82%',
          textAlign: 'center',
          fontFamily: '"DejaVu Sans Mono", "Courier New", monospace',
          fontWeight: 700,
          fontSize: 52,
          lineHeight: 1.25,
          letterSpacing: 1,
          color: '#e8e4d0',
          fontStyle: italic ? 'italic' : 'normal',
          textShadow: '4px 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000',
        }}
      >
        {shown}
        {/* Keep layout stable while typing. */}
        <span style={{visibility: 'hidden'}}>{line.text.slice(shown.length)}</span>
      </div>
    </AbsoluteFill>
  );
};
