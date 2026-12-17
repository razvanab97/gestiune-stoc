#!/usr/bin/env node
/* Test Update #884: în lista din Comenzi Platforme, comenzile CU AWB și cu o linie fără produs asociat urcă primele în platforma lor
   (și cu „Cu stoc sus”). Sortarea REALĂ din pcxRenderOrders (bucata keyed → sortedList). Rulează: node scripts/pcx-noprod-top.test.js */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const a=src.indexOf('    const keyed=list.map((idxs,pos)=>'),b=src.indexOf('.map(x=>x.idxs);',a)+16;
if(a<0||b<16)throw new Error('lipsește sortarea din pcxRenderOrders');
let failed=0;const eq=(n,x,y)=>{const ok=JSON.stringify(x)===JSON.stringify(y);if(!ok)failed++;console.log((ok?'OK   ':'FAIL ')+n+(ok?'':`\n       primit:   ${JSON.stringify(x)}\n       așteptat: ${JSON.stringify(y)}`));};
const run=(lines,stockSort,ready={},dl={})=>new Function('pcImpParsed','pcxStockSort',`
  const list=pcImpParsed.map((x,i)=>[i]);
  const pcxGroupHasAwb=g=>!!pcImpParsed[g[0]].awb,pcxOrderStockReady=g=>!!(${JSON.stringify(ready)})[pcImpParsed[g[0]].id],pcxGroupDeadline=g=>(${JSON.stringify(dl)})[pcImpParsed[g[0]].id]||0;
  ${src.slice(a,b)}
  return sortedList.map(g=>pcImpParsed[g[0]].id);`)(lines,stockSort);
const L=[{id:'A',awb:'',produsId:1},{id:'B',awb:'',produsId:null},{id:'C',awb:'X1',produsId:2},{id:'D',awb:'X2',produsId:null},{id:'E',awb:'X3',produsId:null,newProduct:true},{id:'F',awb:'X4',produsId:null}];
eq('fără „Cu stoc sus”: AWB + fără produs sus (ordinea lor păstrată), apoi cu AWB, apoi fără AWB',run(L,false),['D','F','C','E','A','B']);
eq('fără AWB și fără produs NU urcă (încă nu e de lucrat pe el)',run(L,false).indexOf('B')>run(L,false).indexOf('C'),true);
eq('„produs nou” ales = are produs, nu urcă',run(L,false).indexOf('E')>run(L,false).indexOf('F'),true);
eq('cu „Cu stoc sus”: tot ele primele, apoi stoc/termen',run(L,true,{A:1,C:1},{C:5,A:3}),['D','F','A','C','E','B']);
const G=[{id:'M',awb:'X',produsId:3},{id:'M2',awb:'X',produsId:null}];   // comandă cu 2 produse, unul neasociat
eq('comandă cu mai multe produse: una neasociată e de ajuns',new Function('pcImpParsed','pcxStockSort',`const list=[[0,1],[2]];const pcxGroupHasAwb=()=>true,pcxOrderStockReady=()=>0,pcxGroupDeadline=()=>0;${src.slice(a,b)}return sortedList.map(g=>g.length);`)([...G,{id:'Z',awb:'Y',produsId:5}],false),[2,1]);
console.log(failed?`\n${failed} TESTE EȘUATE`:'\nToate testele au trecut.');process.exit(failed?1:0);
