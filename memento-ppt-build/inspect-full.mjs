import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const p=await PresentationFile.importPptx(await FileBlob.load('C:/Users/OMEN/Downloads/Memento_ppt_16_Slides_final (1).pptx'));
const x=await p.inspect({kind:'slide,textbox,shape,image',maxChars:300000});
await fs.writeFile('D:/Memento/memento-ppt-build/inspection-full.ndjson',x.ndjson,'utf8');
console.log('done');
