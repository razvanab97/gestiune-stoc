#!/usr/bin/env node
/* Test Asistent AI — „deschide formularul / fișa / pagina produsului” (Update #822): funcțiile REALE din index.html
   (aiChatOpenCmd, aiChatOpenTarget, aiChatRunOpenCmd), fără AI și fără bază. Rulează: node scripts/ai-open.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const grabFn=n=>{let i=src.indexOf('async function '+n+'(');if(i<0)i=src.indexOf('function '+n+'(');if(i<0)throw new Error('lipsește '+n);let d=0,j=src.indexOf('{',src.indexOf(')',i));for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}throw new Error('neînchis '+n);};
let failed=0;const eq=(n,a,b)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(a)}\n       așteptat: ${JSON.stringify(b)}`));};
const P=[{id:7,name:'Bradut 90CM inzapezit',sku:'BR90'},{id:8,name:'Cutie depozitare',sku:'CD1'}];
const world=({draft=null,ctx=null,AIC=[]}={})=>{
  const log={msgs:[],opened:[],drafts:[],fills:[]};
  const dom={};const el=id=>dom[id]||(dom[id]={value:'',disabled:true});
  const env={P,
    findExistingProduct:it=>{const q=String(it.name||'').toLowerCase();const p=P.find(x=>x.sku.toLowerCase()===q||x.name.toLowerCase().includes(q));return p?{product:p}:null;},
    aiChatPersist:async(r,c,t)=>{log.msgs.push([c,t]);},openModal:id=>{log.opened.push(id);return Promise.resolve();},
    aiChatOpenDraft:id=>log.drafts.push(id),aiChatResolveDraft:()=>{},aiChatFillModalFromDraft:d=>log.drafts.push(d._id),
    aiChatFillAcqPrice:d=>{const ok=Number(d.pretAchizitie)>0&&(d.moneda==='EUR'||(d.moneda==='RON'&&d.tipPret!=='necunoscut'));if(ok)log.fills.push([d.pretAchizitie,d.moneda]);return ok;},
    aiChatParsePriceText:t=>{const m=String(t).match(/(\d+(?:[.,]\d+)?)\s*(euro|eur|lei|ron)/i);return m?{pret:Number(m[1].replace(',','.')),moneda:/eu/i.test(m[2])?'EUR':'RON',tipPret:'cu_tva'}:null;},
    showPrev:()=>{},renderImgGallery:()=>{},document:{getElementById:el},AIC,dom};
  const names=Object.keys(env);
  const api=new Function('__d','__c',...names,`let aiChatDraft=__d,aiChatContext=__c,curImg='https://x/vechi.jpg',curImages=[];${['aiChatLastDraft','aiChatOpenCmd','aiChatOpenTarget','aiChatRunOpenCmd','aiChatUpdateCmd','aiChatUpdateTarget','aiChatRunUpdateCmd'].map(grabFn).join('\n')};return{aiChatOpenCmd,aiChatOpenTarget,aiChatRunOpenCmd,aiChatUpdateCmd,aiChatRunUpdateCmd,get img(){return curImg},get gal(){return curImages}}`)(draft,ctx,...names.map(n=>env[n]));
  return{api,log};
};
(async()=>{
  console.log('\n— Recunoaștere —');
  const {api}=world();
  eq('„deschide formularul”',api.aiChatOpenCmd('deschide formularul'),{form:true,nume:''});
  eq('„deschide pagina produsului”',api.aiChatOpenCmd('deschide pagina produsului'),{form:false,nume:''});
  eq('„Deschide fișa produsului Brăduț 90cm.”',api.aiChatOpenCmd('Deschide fișa produsului Brăduț 90cm.'),{form:false,nume:'bradut 90cm'});
  eq('„arată-mi fișa lui”',api.aiChatOpenCmd('arată-mi fișa lui'),{form:false,nume:''});
  eq('NU: întrebări obișnuite rămân la AI',['arată-mi produsele sub minim','arata-mi poza produsului','deschide comenzile produsului','câte s-au vândut','arată-mi top produse','deschide stocul'].map(t=>api.aiChatOpenCmd(t)),[null,null,null,null,null,null]);
  console.log('\n— Ținta —');
  {const {api,log}=world({ctx:{nume:'Bradut 90CM inzapezit',produsId:7}});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide pagina produsului'));
   eq('ultimul produs discutat → fișa lui',[log.opened,log.msgs[0][1]],[[7],'deschide']);}
  {const d={_id:3,nume:'Lampa noua'};const {api,log}=world({draft:d,ctx:{nume:'Lampa noua',produsId:null}});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide formularul'));
   eq('ciornă de produs nou → formular NOU (fără id) completat',[log.drafts,log.opened],[[3],[null]]);}
  {const d={_id:3,nume:'Lampa',created:{id:8,name:'Cutie depozitare'}};const {api,log}=world({draft:d});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide formularul'));
   eq('ciorna deja creată → fișa produsului creat (nu încă un formular nou)',[log.opened,log.drafts],[[8],[]]);}
  {const {api,log}=world({draft:{_id:4,nume:'X'},ctx:{nume:'Cutie depozitare',produsId:8}});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide fisa produsului'));
   eq('discutat alt produs după ciornă → fișa lui, nu ciorna',log.opened,[8]);}
  {const {api,log}=world();
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide fisa BR90'));
   eq('cod în mesaj → acel produs',log.opened,[7]);}
  {const {api,log}=world();
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide formularul'));
   eq('nimic discutat → întreabă, nu deschide nimic',[log.opened,log.drafts,log.msgs[0][1]],[[],[],'eroare']);}
  {const {api,log}=world();
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide fisa Masina zburatoare'));
   eq('produs inexistent → spune clar, nu deschide',[log.opened,/Masina zburatoare|masina zburatoare/.test(log.msgs[0][0])],[[],true]);}

  {const d={_id:5,nume:'Bradut',created:null,asemanatori:[{id:7,nume:'Bradut 90CM inzapezit',confirmatCod:true,confirmatVizual:true}]};const {api,log}=world({draft:d});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide formularul'));
   eq('ciorna a găsit produsul după cod → fișa lui, nu formular nou (fără duplicat)',[log.opened,log.drafts],[[7],[]]);}
  {const d={_id:6,nume:'Y'};const {api,log}=world({AIC:[{_draft:d}]});
   await api.aiChatRunOpenCmd(api.aiChatOpenCmd('deschide formularul'));
   eq('după reîncărcare: ciorna din istoric',log.drafts,[6]);}
  console.log('\n— „actualizează produsul cu poza și prețul” —');
  {const {api}=world();
   eq('recunoaștere',[api.aiChatUpdateCmd('actualizeaza produsul cu poza si pret'),api.aiChatUpdateCmd('Actualizează poza'),api.aiChatUpdateCmd('schimbă prețul la BR90 4,72 euro')],
     [{poza:true,pret:true,nume:''},{poza:true,pret:false,nume:''},{poza:false,pret:true,nume:'br90'}]);
   eq('NU: stoc / comenzi / AWB',['actualizeaza stocul','modifica comanda 123','pune awb pe comanda 5','cate s-au vandut'].map(t=>api.aiChatUpdateCmd(t)),[null,null,null,null]);}
  {const d={_id:9,nume:'Bradut',imageDataUrl:'data:image/jpeg;base64,NOU',pretAchizitie:4.72,moneda:'EUR',tipPret:'necunoscut',asemanatori:[{id:7,nume:'Bradut 90CM inzapezit',motiv:'confirmat vizual',confirmatVizual:true}]};
   const {api,log}=world({draft:d});
   await api.aiChatRunUpdateCmd(api.aiChatUpdateCmd('actualizeaza produsul cu poza si pret'),'','actualizeaza produsul cu poza si pret');
   eq('produsul confirmat vizual primește poza + prețul EUR, fișa deschisă',[log.opened,api.img,log.fills,api.gal],[[7],'data:image/jpeg;base64,NOU',[[4.72,'EUR']],['https://x/vechi.jpg']]);
   eq('mesaj: nu se salvează până la „Salvează”',/Salvează/.test(log.msgs[0][0])&&log.msgs[0][1],'actualizeaza');}
  {const d={_id:9,nume:'Z',imageDataUrl:'data:x',pretAchizitie:3,moneda:'EUR',asemanatori:[{id:7,nume:'A',confirmatVizual:false},{id:8,nume:'B',confirmatVizual:false}]};
   const {api,log}=world({draft:d});
   await api.aiChatRunUpdateCmd(api.aiChatUpdateCmd('actualizeaza produsul cu poza si pret'),'','x');
   eq('doar candidați nesiguri → întreabă care, nu deschide',[log.opened,log.msgs[0][1]],[[],'eroare']);}
  {const {api,log}=world({ctx:{nume:'Cutie',produsId:8}});
   await api.aiChatRunUpdateCmd(api.aiChatUpdateCmd('actualizeaza poza produsului'),'data:image/png;base64,ATASAT','actualizeaza poza produsului');
   eq('poză atașată acum + ultimul produs discutat',[log.opened,api.img],[[8],'data:image/png;base64,ATASAT']);}
  {const {api,log}=world({ctx:{nume:'Cutie',produsId:8}});
   await api.aiChatRunUpdateCmd(api.aiChatUpdateCmd('actualizeaza produsul cu poza si pret'),'','x');
   eq('nimic de pus (fără poză/preț) → spune, nu deschide',[log.opened,log.msgs[0][1]],[[],'eroare']);}
  {const {api,log}=world();
   await api.aiChatRunUpdateCmd(api.aiChatUpdateCmd('schimbă prețul la BR90 4,72 euro'),'','schimbă prețul la BR90 4,72 euro');
   eq('preț scris în mesaj + cod → acel produs, preț EUR',[log.opened,log.fills],[[7],[[4.72,'EUR']]]);}
  console.log('\n— Legat în aiChatSend înainte de clasificarea AI —');
  const send=grabFn('aiChatSend');
  eq('rutele „actualizează” e înainte de clasificare',send.indexOf('aiChatUpdateCmd(text)')>0&&send.indexOf('aiChatUpdateCmd(text)')<send.indexOf('aiChatClassifyIntent('),true);
  eq('ruta există și e înainte de aiChatClassifyIntent',send.indexOf('aiChatOpenCmd(text)')>0&&send.indexOf('aiChatOpenCmd(text)')<send.indexOf('aiChatClassifyIntent('),true);
  console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');
  process.exit(failed?1:0);
})();
