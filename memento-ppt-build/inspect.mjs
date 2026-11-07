import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const source = 'C:/Users/OMEN/Downloads/Memento_ppt_16_Slides_final (1).pptx';
const build = 'D:/Memento/memento-ppt-build';
const p = await PresentationFile.importPptx(await FileBlob.load(source));
const inspection = await p.inspect({kind:'slide,textbox,shape,image,table,chart,notes,layout', maxChars:50000});
await fs.writeFile(`${build}/inspection.ndjson`, inspection.ndjson, 'utf8');
for (let i=0;i<p.slides.items.length;i++) {
 const slide=p.slides.items[i];
 const png=await p.export({slide,format:'png',scale:1});
 await fs.writeFile(`${build}/slide-${String(i+1).padStart(2,'0')}.png`,new Uint8Array(await png.arrayBuffer()));
}
console.log(`slides=${p.slides.items.length}`);
console.log(inspection.ndjson);


