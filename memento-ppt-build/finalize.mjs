import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const skillDir='C:/Users/OMEN/.codex/plugins/cache/openai-primary-runtime/presentations/26.1105.12137/skills/presentations';
const workspaceDir='D:/Memento';
const candidatePath='D:/Memento/memento-ppt-build/Memento_usecase_draft.pptx';
const finalPath='D:/Memento/output/Memento_usecase_diagram_updated.pptx';
const stagingDir='D:/Memento/memento-ppt-build/finalizer';
await fs.mkdir(stagingDir,{recursive:true});
const {finalizePresentation}=await import(pathToFileURL(path.join(skillDir,'container_tools/artifact_tool_utils.mjs')).href);
const result=await finalizePresentation({
 workspaceDir,candidatePath,finalPath,
 pythonExecutable:'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe',
 integrityValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit'],
 explicitTotalSlideCount:16,
 fontPolicy:{basis:'reference',families:['Aptos'],referencePath:'C:/Users/OMEN/Downloads/Memento_ppt_16_Slides_final (1).pptx',referenceSha256:'629ffc4f4d7a0f32985f993994a3578292e848b8a754017635c996e7f5cd8b93'},
 verifyArtifactToolImport:true,
 receiptPath:path.join(stagingDir,'Memento_usecase_diagram_updated.validation.json')
});
console.log(JSON.stringify(result,null,2));

