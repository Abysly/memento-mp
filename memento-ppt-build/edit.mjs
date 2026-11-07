import fs from 'node:fs/promises';
import { FileBlob, PresentationFile } from 'file:///C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1105-1297-0_26.1105.1297.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const source='C:/Users/OMEN/Downloads/Memento_ppt_16_Slides_final (1).pptx';
const build='D:/Memento/memento-ppt-build';
const p=await PresentationFile.importPptx(await FileBlob.load(source));
const slide=p.slides.items[7];
const remove=[
'sh/w3ed8r6x','sh/x4ne1wni','sh/i5wva1o3','sh/jq5w365o','sh/kredcr6t','sh/5sne5wne','sh/6twve1oz','sh/7u5w765k','sh/svydgb65','sh/tw7e9gnq','sh/lgbepgvm',
'sh/ri9g7uhw','sh/6h0fypgb','sh/tkby9kzm','sh/sjix0zy1','sh/je9g3ahk','sh/id0fu50z',
'sh/o7ydoret','sh/98rehwve','sh/m5gvmhwn','sh/n6pwfmd8','sh/0jydkreh','sh/1k7edwv2','sh/ehgvihwr','sh/zipwbmdc','sh/kfixwbe1','sh/m9sb2x4v'
];
p.delete(remove);
const boundary=slide.shapes.add({geometry:'rect',name:'Memento system boundary',position:{left:250,top:170,width:780,height:476},fill:'none',line:{style:'solid',fill:'#5EEAD4',width:1.5}});
const caption=slide.shapes.add({geometry:'textbox',name:'System boundary label',position:{left:270,top:176,width:740,height:24},fill:'none',line:{style:'solid',fill:'none',width:0}});
caption.text='MEMENTO APPLICATION'; caption.text.style={fontSize:15,typeface:'Aptos',color:'#5EEAD4',bold:true,alignment:'center'};
function addActor(name,x,y,color){const a=slide.shapes.add({geometry:'ellipse',name,position:{left:x,top:y,width:160,height:76},fill:'#141C31',line:{style:'solid',fill:color,width:1.6}});a.text=name;a.text.style={fontSize:18,typeface:'Aptos',color:'#F8FAFC',bold:true,alignment:'center'};return a;}
const patient=addActor('Patient',22,367,'#A78BFA');
const caregiver=addActor('Caregiver',1098,367,'#FB7185');
const patients=['Daily orientation','Identity and safe residence information','Emergency grounding','Call caregiver in an emergency','Daily routine checklist','Daily mood check-in','Ask Memento AI','Memory games and quizzes',"Listen to a loved one's voice",'Audio navigation home','Dictate a memory','Log medication actions'];
const caregivers=['Browse past memories','Loved ones directory','Listen to voice introductions','Journey map and safe zones','Open caregiver portal','Manage patient profile and contacts','Add memories from photos','Record or upload voice notes','Generate soothing stories','Review detected faces in photos','Confirm suggested face matches','Manage routines and exceptions','Set safe-zone alerts'];
function addUseCase(label,x,y,color){const n=slide.shapes.add({geometry:'ellipse',name:label,position:{left:x,top:y,width:365,height:28},fill:'#141C31',line:{style:'solid',fill:color,width:1.35}});n.text=label;n.text.style={fontSize:13,typeface:'Aptos',color:'#F8FAFC',bold:true,alignment:'center'};return n;}
for(let i=0;i<patients.length;i++){const node=addUseCase(patients[i],269,207+i*32,'#5EEAD4');slide.shapes.connect(patient,node,{kind:'straight',fromSide:'right',toSide:'left',line:{style:'solid',fill:'#A78BFA',width:1.25}});}
for(let i=0;i<caregivers.length;i++){const node=addUseCase(caregivers[i],646,207+i*32,'#FB7185');slide.shapes.connect(caregiver,node,{kind:'straight',fromSide:'left',toSide:'right',line:{style:'solid',fill:'#FB7185',width:1.25}});}
const png=await p.export({slide,format:'png',scale:1.5});
await fs.writeFile(`${build}/usecase-after.png`,new Uint8Array(await png.arrayBuffer()));
const out=await PresentationFile.exportPptx(p); await out.save(`${build}/Memento_usecase_draft.pptx`);
const check=await p.inspect({kind:'slide,textbox,shape',search:'Daily orientation|Daily mood|Daily routine|Caregiver|Patient|Memento application|MEMENTO APPLICATION',maxChars:12000});
await fs.writeFile(`${build}/usecase-after.ndjson`,check.ndjson,'utf8');
console.log(`slides=${p.slides.items.length}; usecase feature nodes=${patients.length+caregivers.length}`);
