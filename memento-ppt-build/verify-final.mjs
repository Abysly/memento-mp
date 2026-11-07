import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const out='D:/Memento/output/Memento_usecase_diagram_updated.pptx'; const dir='D:/Memento/memento-ppt-build/final-render'; await fs.mkdir(dir,{recursive:true});
const p=await PresentationFile.importPptx(await FileBlob.load(out));
for(let i=0;i<p.slides.items.length;i++){const b=await p.export({slide:p.slides.items[i],format:'png',scale:1});await fs.writeFile(`${dir}/slide-${String(i+1).padStart(2,'0')}.png`,new Uint8Array(await b.arrayBuffer()));}
const x=await p.inspect({kind:'slide,textbox,shape',search:'Daily orientation|safe residence information|Emergency grounding|Call caregiver in an emergency|Caregiver|MEMENTO APPLICATION',maxChars:14000}); await fs.writeFile(`${dir}/verified.ndjson`,x.ndjson,'utf8');
console.log(`Final deck rendered: ${p.slides.items.length} slides.`); console.log(x.ndjson);
