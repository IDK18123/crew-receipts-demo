import {Config} from '@remotion/cli/config';

// Software GL inside headless Chromium. 'angle' is faster if you have a GPU.
Config.setChromiumOpenGlRenderer((process.env.REMOTION_GL as any) ?? 'swangle');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(85);
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
