import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Film, FPS, TOTAL} from './Film';

registerRoot(() => (
  <Composition id="TutorFrenLaunch" component={Film} defaultProps={{bgm: true}} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
));
