import {FileBlob,PresentationFile} from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const p=await PresentationFile.importPptx(await FileBlob.load('C:/Users/OMEN/Downloads/Memento_ppt_16_Slides_final (1).pptx'));
console.log(p.help({search:'slide.shapes.delete|shape.delete|slide.shapes.add|connector|text.range',include:['index','examples','notes'],maxChars:12000}).ndjson);
