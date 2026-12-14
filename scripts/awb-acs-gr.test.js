#!/usr/bin/env node
/* Test etichetă ACS / DPD Grecia (Trendyol GR, Update #876): parseAcsGrLabel + resolveAcsGrLabelMatch REALE din index.html, pe text
   SINTETIC cu structura exactă a etichetei (cum o scoate PDF.js), fără date personale.
   Rulează: node scripts/awb-acs-gr.test.js   (opțional: --real acs-text.json = {fișier:[pagini]} scos din PDF-urile reale) */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grab=n=>{let i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
const cst=n=>{const m=src.match(new RegExp('const '+n+'=.*?;\\n','s'));if(!m)throw new Error('lipsește '+n);return m[0];};
const code=[cst('AWB_CANCEL_RE'),cst('AWB_KNOWN_FALSE_POSITIVES'),cst('AWB_RECIPIENT_HDR_RE'),cst('NAME_TRANSLIT'),cst('NAME_TRANSLIT_RE'),
  ...['awbLooksCanceled','awbNorm','awbLooksPlausible','awbFromFilename','awbApplyFilenameOrderId','parseAcsGrLabel','parseAwbLabelText','nameTranslit','awbNameTok','safeNameScore',
      'pcomAwbIsOrderNumber','pcomHasRealAwb','pcomIsGrOrder','resolveAcsGrLabelMatch','awbInferPlatformHint'].map(grab)].join('\n');
const A=new Function('S',code.replace(/\bPCOM\b/g,'S.PCOM').replace(/\bpcImpParsed\b/g,'S.pending')+';return{parseAcsGrLabel,parseAwbLabelText,resolveAcsGrLabelMatch,awbLooksPlausible,awbInferPlatformHint}');
const S={PCOM:[],pending:[]},X=A(S);
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const label=({dpd='81431952805',acs='2905832053',name='Eleni Papadopoulou',phone='+306900000001',cod='15.61',bar=true}={})=>[
  bar?`1 - 0 008 ${dpd.slice(1,4)} ${dpd.slice(4,7)} ${dpd.slice(7,10)} ${dpd.slice(10)} - 286 000 000 16 1 1`:'',' ','AB HOMES','s. Erbiceni [707190] La Spalatoria AB TEXTILE',
  dpd?`${dpd} sender`:'sender','hub proffice ATHENS - DPD GR','2 2 286 16.12','Αρ.ΑποστολήςΠροέλευσηΤεμ. ΒάροςΚωδ.Πελ./Cust CodeΗμ.Εκτπ./Print Date',
  `${acs} ΘΣ 1 1.00 2ΘΣ232960 12/12/2026`,'ΑΠΟΣΤΟΛΕΑΣ AB HOMES Χρέωση/Debit:','ΑΠΟΣΤΟΛΕΑ','Διεύθυνση 5th KLM NATIONAL ROAD Κύριο/Main AWB:','THESSALONIKI-KALOCHORI',
  'Ταχ.Κωδ 57009 Πόλη THESSALONIKI-KALOCHOR Ποσό/COD:',`Τηλ. +40700000000${cod?' '+cod+' €':''}`,`ΠΑΡΑΛΗΠΤΗΣ ${name}`,'Προορισμός','Διεύθυνση Odos 1','Ταχ.Κωδ 17342 Πόλη ATHINA',
  `Τηλ. ${phone} 01`,'*Οι οδηγίες παράδοσης δεν δεσμεύουν την ACS αν δεν συνδυάζονται με σχετική υπηρεσία','ACS AEE Πέτρου Ράλλη 36-38','12241 Αιγάλεω, Τηλ 210819000'].join('\n');

console.log('\n— Citire etichetă —');
const p=X.parseAwbLabelText(label());
eq('AWB = DPD 81431952805 (nu codul de client 2ΘΣ232960, nu telefonul), ACS-ul ca alternativă, destinatar, telefon, suma COD',p,
  {acsGrLabel:true,courier:'ACS',awb:'81431952805',destinatar:'Eleni Papadopoulou',destinatarPhone:'+306900000001',awbAlt:'2905832053',suma:15.61});
eq('AWB plauzibil pentru ACS',X.awbLooksPlausible(p.awb,p.courier),true);
eq('fără suma COD pe etichetă → fără „suma” (telefonul expeditorului nu e luat drept sumă)',X.parseAwbLabelText(label({cod:''})).suma,undefined);
eq('fără linia „814… sender” → AWB-ul DPD din codul de bare',X.parseAwbLabelText(label({dpd:'81426347719'}).replace(/^81426347719 sender$/m,'sender')).awb,'81426347719');
eq('fără DPD deloc → numărul ACS e AWB-ul',X.parseAwbLabelText(label({dpd:'',bar:false})).awb,'2905832053');
eq('etichetă anulată → courierCanceled',X.parseAwbLabelText('ANULAT\n'+label()),{courierCanceled:true,awb:'81431952805'});
eq('alte etichete nu sunt luate drept ACS',[X.parseAcsGrLabel('AWB: 7000181277640\nContinut: 11818371559'),X.parseAwbLabelText('AWB: 7000181277640\nServiciu: Standard\nContinut: 11818371559').courier],[null,'FAN Courier']);
eq('platforma sugerată în căutarea manuală = Trendyol',X.awbInferPlatformHint(p),'Trendyol');

console.log('\n— Asociere cu comanda —');
const o=(id,nume,x={})=>({platforma:'trendyol',comandaId:id,clientNume:nume,tara:'GR',moneda:'EUR',pretTotalCuTva:15.98,awb:'',awbExtra:[],anulata:false,impachetat:false,...x});
S.PCOM=[o('11935465920','Eleni Papadopoulou'),o('11935000001','Maria Georgiou'),o('11935000002','Eleni Papadopoulou',{tara:'BG'}),o('11935000003','Eleni Papadopoulou',{tara:'RO',moneda:'RON'})];
let r=X.resolveAcsGrLabelMatch(p);
eq('comanda din Grecia cu același nume, nu cea BG/RO cu același nume',[r.comandaId,r.matchScore,!!r._pendingMatch],['11935465920',1,false]);
S.PCOM=[o('11935465920','Ελένη Παπαδοπούλου')];
eq('numele în greacă pe comandă, latin pe etichetă → tot găsită',X.resolveAcsGrLabelMatch(p).comandaId,'11935465920');
S.PCOM=[o('11935465920','Eleni Kosta')];
eq('un singur cuvânt comun (prenumele) nu e dovadă → fără asociere',X.resolveAcsGrLabelMatch(p).comandaId,undefined);
S.PCOM=[o('1','Eleni Papadopoulou',{pretTotalCuTva:40}),o('2','Eleni Papadopoulou',{pretTotalCuTva:15.7})];
eq('același client, 2 comenzi → câștigă cea cu suma etichetei',X.resolveAcsGrLabelMatch(p).comandaId,'2');
S.PCOM=[o('1','Eleni Papadopoulou',{pretTotalCuTva:40}),o('2','Eleni Papadopoulou',{pretTotalCuTva:41})];
eq('același client, 2 comenzi, nicio sumă potrivită → ambiguu (nu ghicește)',X.resolveAcsGrLabelMatch(p).acsGrAmbiguous,true);
S.PCOM=[o('11824598207','Alt Nume',{awb:'2905832053',impachetat:true}),o('11935465920','Eleni Papadopoulou')];
r=X.resolveAcsGrLabelMatch(p);
eq('etichetă recitită: numărul ACS deja salvat pe o comandă → aceea, exact (și AWB-ul rămâne cel salvat)',[r.comandaId,r.awb,r.acsExact],['11824598207','2905832053',true]);
S.PCOM=[o('11935465920','Alt Nume',{awb:'81431952805'})];
eq('AWB-ul DPD deja salvat → comanda lui, chiar cu alt nume',X.resolveAcsGrLabelMatch(p).comandaId,'11935465920');
S.PCOM=[o('11935465920','Eleni Papadopoulou',{awb:'81400000000'})];
eq('comanda care are deja ALT AWB real nu e candidată',X.resolveAcsGrLabelMatch(p).comandaId,undefined);
S.PCOM=[o('11935465920','Eleni Papadopoulou',{awb:'11935465920'})];
eq('„AWB” = numărul comenzii (greșeală veche) → rămâne candidată',X.resolveAcsGrLabelMatch(p).comandaId,'11935465920');
S.PCOM=[];S.pending=[o('11935465920','Eleni Papadopoulou')];
r=X.resolveAcsGrLabelMatch(p);
eq('comandă încă „Neinclus” în previzualizare → potrivită, marcată de inclus',[r.comandaId,r._pendingMatch],['11935465920',true]);
S.pending=[o('11935465920','Eleni Papadopoulou',{tara:''})];
eq('linie fără țară, Trendyol în EUR → acceptată ca Grecia',X.resolveAcsGrLabelMatch(p).comandaId,'11935465920');
S.pending=[];

const ri=process.argv.indexOf('--real');
if(ri>0){
  console.log('\n— Etichete reale (text PDF.js) —');
  const d=JSON.parse(fs.readFileSync(process.argv[ri+1],'utf8'));let n=0,ok=0;
  Object.entries(d).forEach(([f,pages])=>pages.forEach((t,i)=>{if(!/ACS\s+AEE/.test(t))return;n++;const q=X.parseAwbLabelText(t);const good=q&&q.acsGrLabel&&/^81\d{9}$/.test(q.awb)&&/^\d{10}$/.test(q.awbAlt||'')&&q.destinatar.length>3&&/^\+30\d{10}$/.test(q.destinatarPhone);
    if(good)ok++;console.log((good?'  ok ':'  !! ')+f+' p'+(i+1)+' AWB '+(q&&q.awb)+' / ACS '+(q&&q.awbAlt)+(q&&q.suma!=null?' · COD '+q.suma:''));}));
  eq(`toate etichetele reale citite complet (${ok}/${n})`,ok,n);
}
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
process.exit(failed?1:0);
