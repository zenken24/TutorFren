// QA stills: node render-stills.mjs 30 200 400 ...
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
const serveUrl = await bundle({entryPoint: 'src/index.tsx'});
const puppeteerInstance = await openBrowser('chrome');
const composition = await selectComposition({serveUrl, id: 'TutorFrenLaunch', puppeteerInstance});
for (const frame of process.argv.slice(2).map(Number)) await renderStill({serveUrl, composition, frame, output: `out/qa/f${String(frame).padStart(4, '0')}.png`, scale: 0.5, puppeteerInstance});
await puppeteerInstance.close({silent: true});
