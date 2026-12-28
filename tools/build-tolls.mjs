// Gera app/portagens.js: cada lanço oficial (preço 2026, classes 1 e 2) com um ponto de deteção por sentido.
// Fontes: IMT (tabela 2026), Ascendi (A7/A11/A16/A17/A29/A4/A41/A42), calculador IP (A8 Leiria, A19, A28, A33), geometria OSM.
import fs from 'fs';
const els=JSON.parse(fs.readFileSync(new URL('./osm.json',import.meta.url))).elements;
const K=k=>k.replace(/\s/g,'').toUpperCase();
els.push(...JSON.parse(fs.readFileSync(new URL('./vdg.json',import.meta.url))).elements); // Ponte Vasco da Gama (ref. PVG)
const J={},W={};
const jn=new Map(els.filter(e=>e.type=='node'&&e.tags?.highway=='motorway_junction').map(n=>[n.lat.toFixed(6)+n.lon.toFixed(6),n]));
for(const w of els)if(w.type=='way')for(const r of w.tags.ref.split(';')){const k=K(r);(W[k]??=[]).push(w);
  for(const g of w.geometry){const n=jn.get(g.lat.toFixed(6)+g.lon.toFixed(6));if(n?.tags.ref)((J[k]??={})[n.tags.ref.trim()]??=[]).push([n.lat,n.lon])}}
for(const m in J)for(const e in J[m]){const a=J[m][e];const q=Math.max(...a.flatMap(x=>a.map(y=>Math.hypot((x[0]-y[0])*111.2,(x[1]-y[1])*86.6))));if(q>2.5)a.repetido=1;if(0)console.log('NÓ REPETIDO',m,e,q.toFixed(1)+' km',[...new Set(a.map(x=>x.map(z=>z.toFixed(3)).join(',')))].join(' '))}
const avg=a=>[a.reduce((s,x)=>s+x[0],0)/a.length,a.reduce((s,x)=>s+x[1],0)/a.length];
const pt=(m,e)=>Array.isArray(e)?e:J[m]?.[e]&&!J[m][e].repetido?avg(J[m][e]):(()=>{throw Error(`nó ${m} ${e}`)})();
const kx=.779*111.2,ky=111.2;const v=(a,b)=>[(b[1]-a[1])*kx,(b[0]-a[0])*ky];const d=(a,b)=>Math.hypot(...v(a,b));
const out=[];
function add(m,nome,a,b,c1,c2,{only,ref}={}){
  if(!c1)return;const A=pt(m,a),B=pt(m,b),AB=v(A,B);const s=[];const km=d(A,B);if(c1/km<.055||c1/km>.16)console.log('preço/km',m,nome,c1,km.toFixed(1)+' km',(c1/km).toFixed(3));
  for(const dir of [1,-1]){ if(only&&only!=dir)continue;
    let best=null;for(const w of W[ref||m]||[])for(let i=1;i<w.geometry.length;i++){
      const p=[w.geometry[i-1].lat,w.geometry[i-1].lon],q=[w.geometry[i].lat,w.geometry[i].lon],h=v(p,q),L=Math.hypot(...h);if(L<.015)continue;
      const cos=(h[0]*AB[0]+h[1]*AB[1])/L/Math.hypot(...AB)*dir;if(cos<.15)continue;
      const c=[(p[0]+q[0])/2,(p[1]+q[1])/2],x=Math.max(d(c,A),d(c,B));if(!best||x<best.x)best={x,c,h:Math.round((Math.atan2(h[0],h[1])*180/Math.PI+360)%360)}}
    if(!best||best.x>d(A,B)*.85+.6){console.log('AVISO',m,nome,dir,best?.x.toFixed(2),d(A,B).toFixed(2));if(!best)continue}
    s.push([+best.c[0].toFixed(6),+best.c[1].toFixed(6),best.h])}
  out.push({a:m,n:nome,p:[c1,c2],s})}
// pórtico: ponto conhecido -> segmento mais próximo em cada sentido
function gantry(m,nome,pos,c1,c2){const g=pos;const s=[];
  let near=[];for(const w of W[m]||[])for(let i=1;i<w.geometry.length;i++){const p=[w.geometry[i-1].lat,w.geometry[i-1].lon],q=[w.geometry[i].lat,w.geometry[i].lon],h=v(p,q);if(Math.hypot(...h)<.01)continue;const c=[(p[0]+q[0])/2,(p[1]+q[1])/2];near.push({x:d(c,g),c,h:(Math.atan2(h[0],h[1])*180/Math.PI+360)%360})}
  near.sort((a,b)=>a.x-b.x);const f=near[0];const o=near.find(n=>Math.abs(((n.h-f.h+540)%360)-180)>120);
  if(f.x>.5||o.x>.7)console.log('AVISO pórtico',m,nome,f.x,o.x);
  for(const n of [f,o])s.push([+n.c[0].toFixed(6),+n.c[1].toFixed(6),Math.round(n.h)]);
  out.push({a:m,n:nome,p:[c1,c2],s})}
// série: nós consecutivos + nomes + preços
function serie(m,nos,nomes,c1,c2){for(let i=0;i<c1.length;i++)add(m,`${nomes[i]} – ${nomes[i+1]}`,nos[i],nos[i+1],c1[i],c2[i])}
serie('A1',['2','2A','3','3A',[39.017,-8.966],'4','5','5A','6',[39.271,-8.719],'7','8','9','10','10A','11','12','13',[40.375,-8.493],'15','16','17','18','18A','18B'],
 ['Alverca','V. F. Xira II','V. F. Xira I','Castanheira','A10','Carregado','Aveiras de Cima','Cartaxo','Santarém','A15','Torres Novas','Fátima','Leiria','Pombal','Soure','Condeixa','Coimbra Sul','Coimbra Norte','Mealhada','Aveiro Sul','Albergaria','Estarreja','Feira','Espinho','Carvalhos'],
 [.5,.25,.5,.15,.1,1.1,1,.7,.15,2.65,2.05,1.45,2.45,1.45,1.25,.5,.55,.85,2.1,1.25,.95,1.45,.95,.7],
 [.85,.5,.85,.25,.2,1.95,1.75,1.25,.2,4.65,3.55,2.5,4.25,2.55,2.2,.85,1,1.45,3.7,2.2,1.7,2.5,1.7,1.25]);
serie('A2',['2','3','4','5','6','7','8','9','10','11','12','13','14','15'],['Fogueteiro','Coina','Palmela','A12','Marateca','A6/A13','Alcácer do Sal','Grândola Norte','Grândola Sul','Aljustrel','Castro Verde','Almodôvar','S. B. Messines','Paderne (A22)'],
 [.9,.85,.1,1.85,.25,2.7,2.4,1.65,3.45,2.95,1.8,3.6,1.3],[1.55,1.5,.15,3.25,.45,4.75,4.2,2.85,6.05,5.15,3.2,6.25,2.3]);
serie('A3',['4','5','6','7','8','9','10','11','12','13','14'],['Maia','Santo Tirso','Famalicão','Cruz','Braga Sul','Braga Oeste','EN 201','Ponte de Lima Sul','Ponte de Lima Norte','EN 303','Valença'],
 [1.15,.5,.75,.8,.5,2.2,1.1,.1,2.25,.85],[2.05,.85,1.35,1.35,.85,3.8,1.9,.15,3.95,1.5]);
out.push({a:'A3',n:'Braga Sul – Celeirós',p:[.25,.4],s:[[41.507575,-8.45501,90],[41.507654,-8.454987,270]]}); // ramo de ligação A3–A11
serie('A4',['7','8','9','10','11','12','13','14','15'],['Ermesinde','Valongo','Campo','Baltar','Paredes','Guilhufe','Penafiel','Castelões','Amarante'],[.4,.4,.65,.5,.3,.2,.75,1.55],[.7,.65,1.15,.85,.5,.35,1.3,2.75]);
serie('A5',['6','7','8','9','12'],['Estádio Nacional','Oeiras','Carcavelos','Estoril','Cascais'],[.4,.7,.9,.5],[.75,1.35,1.75,.95]);
serie('A6',['1','2','3','4','5','6','7','8','9'],['A2/A13','Vendas Novas','Montemor Poente','Montemor Nascente','Évora Poente','Évora Nascente','Estremoz','Borba','Elvas'],[2.15,2.05,.65,1.65,1.75,3.2,1.3,2.4],[3.75,3.6,1.15,2.9,3.05,5.65,2.25,4.2]);
serie('A7',['1','3','4','5','6','7','8','9','10','11','12','13','14'],['Vila do Conde','EN 206','Famalicão','A3','Ceide','Ave','Selho','Guimarães Sul','Calvos','Fafe','Basto','Ribeira de Pena','Vila Pouca de Aguiar'],
 [.3,1.95,.15,.4,.75,.45,.5,.5,1.1,2.2,1.5,1.55],[.55,3.4,.3,.65,1.35,.85,.9,.9,1.9,3.85,2.6,2.75]);
serie('A8',['3A',[38.909,-9.207],'5','6','7','8','9','10','11'],['CREL','Lousa','Malveira','Enxara','Torres Vedras Sul','Torres Vedras Norte','Ramalhal','Campelos','Bombarral'],[.75,.2,.85,1.05,.65,.25,1.05,.85],[1.35,.35,1.5,1.8,1.1,.4,1.8,1.5]);
serie('A8',['19','20','21','22','23','24','24A','25','26'],['Caldas da Rainha','Tornada','Alfeizerão','Valado dos Frades','Pataias','Marinha Grande Sul','A17','Marinha Grande Este','Leiria Sul'],[.4,.8,1.3,.75,1.05,.35,.15,.45],[.65,1.45,2.3,1.35,1.8,.6,.25,.8]);
serie('A9',['1','2','2A','3','4','5','6','7','8'],['Estádio Nacional','Queluz','A16','Pontinha','Odivelas','A8','Bucelas','A10','Alverca'],[.35,.3,.35,.75,.4,.35,.9,.35],[.65,.55,.6,1.3,.65,.65,1.6,.6]);
serie('A10',['1','2','4','5','6'],['A9','Arruda dos Vinhos','Carregado (A1)','Benavente','A13'],[.75,1.2,1.55,.8],[1.3,2.05,2.7,1.4]);
serie('A11',['1','2','3','4','5','7','8'],['Apúlia','EN 205','Barcelos','Braga Oeste','Braga (Ferreiros)','Celeirós','Guimarães Oeste'],[.45,.95,1.1,.55,.4,1.4],[.8,1.7,1.95,.95,.7,2.45]);
add('A11','Guimarães Oeste – Selho','8','9',.2,.35);
// A11 sul (Calvos – Castelões)
serie('A11',['10','12','13'],['Calvos','Vizela','Felgueiras'],[.8,.4],[1.45,.65]);
serie('A11',['13','14','15','16'],['Felgueiras','Lousada','EN 15','EN 211'],[.6,.65,.25],[1.05,1.15,.45]);
add('A11','EN 211 – Castelões','16',[41.234,-8.201],.05,.1);
serie('A12',['3','2','5x','1'].map(x=>x=='5x'?[38.583,-8.878]:x),['Montijo','Pinhal Novo','A2','Setúbal'],[1.1,1,.35],[1.95,1.8,.65]);
serie('A13',['6','5','4','3','2','1'],['Almeirim','Salvaterra de Magos','A10','Santo Estêvão','Pegões','Marateca'],[2.75,1.3,1.15,2.1,1.1],[4.85,2.3,2.05,3.65,1.95]);
serie('A14',['4','5','6','7','8'],['Santa Eulália','Montemor-o-Velho','EN 335','Ançã','Coimbra Norte'],[.5,.85,1.05,.5],[.9,1.5,1.8,.85]);
serie('A15',['1','2','3','4','5',[39.2995,-8.827],[39.271,-8.719]],['Arnóia','A-dos-Negros','A-dos-Francos','Rio Maior Oeste','Rio Maior Este','Malaqueijo','A1'],[.45,.95,.6,.35,.8,1.15],[.75,1.7,1.1,.65,1.4,2.05]);
add('A16','Idanha – CREL','13','12',.65,1.15);add('A16','Sacotes – Telhal','10','11',.65,1.1);add('A16','Ranholas – Linhó','7','6',1.2,2.1);
serie('A17',['1','2','3','4',[39.944,-8.77],'6','7','8','9','10','11','12'],['A8','Leiria Norte','Monte Real','Monte Redondo','Guia','Louriçal','Marinha das Ondas','A14','Quiaios','Tocha','Mira','Mira PV'],
 [1.1,.5,.55,.7,.6,.7,1.75,.95,1.55,1.1,.5],[1.95,.85,1,1.25,1.05,1.25,3.1,1.65,2.7,1.95,.85]);
serie('A21',[[38.965,-9.405],[38.941,-9.358],'3',[38.9416,-9.2465],[38.927,-9.22]],['Ericeira','Mafra Oeste','Mafra Este','Malveira','Venda do Pinheiro'],[.55,.75,.55,.35],[1,1.3,1,.65]);
serie('A32',['1','2','3','4','5','6','7','8'],['EN 224','EN 227','Feira','Louredo','Canedo','A41','Olival','A1'],[.2,.9,.6,.4,.35,.4,.6],[.4,1.6,1,.7,.6,.7,1.1]);
serie('A41',['19','18','17','16','15','14','13','12','11','10'],['Argoncilhe','Sandim','A32','Medas','A43','Aguiar de Sousa','Z.I. Campo','A4','Gandra','A42'],[.65,.15,.55,.3,.65,.35,.15,.4,.25],[1.1,.25,.95,.55,1.15,.65,.3,.75,.45]);
serie('A43',['6','7','8'],['Gondomar','Gens','A41'],[.45,.4],[.8,.65]);
// Pórticos eletrónicos
gantry('A4','Custóias – Via Norte',[41.20705,-8.6289],.15,.25);gantry('A4','Via Norte – Ponte da Pedra',[41.2020,-8.6162],.15,.3);
serie('A41',['1','2','3','4','5','6'],['Freixieiro','Aeroporto','EN 13','EN 14','EN 107','Maia'],[.15,.15,.1,.25],[.25,.25,.2,.5]);
add('A41','Maia – Alfena','6','7',.1,.2);add('A41','Alfena – Santo Tirso','7','8',.45,.75);add('A41','Ermida (A42)','9','10',.05,.1);
gantry('A42','A41 – Lordelo',[41.2443,-8.4356],.35,.65);gantry('A42','Paços de Ferreira – EN 106',[41.2596,-8.3513],.35,.6);gantry('A42','EN 106 – Lousada',[41.2889,-8.3139],.35,.65);
gantry('A17','Mira – Ponte de Vagos',[40.4611,-8.6935],.65,1.1);gantry('A17','Vagos – Ílhavo',[40.5622,-8.6151],.35,.55);gantry('A17','Aveiro Sul – S. Bernardo',[40.6185,-8.5907],.4,.7);
gantry('A29','Salreu – Estarreja',[40.7539,-8.5421],.65,1.1);gantry('A29','Estarreja – Ovar',[40.8382,-8.5648],.5,.85);gantry('A29','Arada – Maceda',[40.9084,-8.606],.45,.85);gantry('A29','ER 1-18 – Miramar',[41.0792,-8.6347],.3,.55);
gantry('A28','IC 24 – EN 104',[41.2663,-8.7018],.55,1.05);gantry('A28','Póvoa de Varzim – Apúlia',[41.4306,-8.7447],.8,1.3);
gantry('A19','São Jorge – Batalha',[39.6578,-8.847],.7,1.2);gantry('A19','Batalha – Leiria',[39.6913,-8.8475],.75,1.3);
gantry('A8','Leiria Sul – Cortes',[39.72395,-8.8165],.3,.55);gantry('A8','Cortes – Pousos',[39.7276,-8.783],.35,.55);
gantry('A33','Casas Velhas – Belverde',[38.6207,-9.1823],.75,1.35);gantry('A33','Belverde – Coina',[38.6028,-9.1207],.85,1.5);gantry('A33','Coina – Penalva',[38.5986,-9.0402],.35,.65);
// Pontes: paga-se só no sentido sul -> norte (entrada em Lisboa)
gantry('A2','Ponte 25 de Abril',[38.6893,-9.1772],2.25,4.85);gantry('PVG','Ponte Vasco da Gama',[38.7560,-9.0360],3.4,7.55);
for(const o of out)if(/^Ponte (25|Vasco)/.test(o.n)){o.b=1;if(o.a=='PVG')o.a='A12'}
fs.writeFileSync(new URL('../app/portagens.js',import.meta.url),
`// Gerado por tools/build-tolls.mjs - taxas oficiais de 2026 com IVA.
// a: autoestrada, n: lanço, p: [classe 1, classe 2] em euros, s: pontos de deteção [lat, lon, rumo], b: ponte (só paga rumo a norte)
globalThis.PORTAGENS=[\n${out.map(o=>JSON.stringify(o)).join(',\n')}\n];\n`);
const sum={};for(const o of out)sum[o.a]=(sum[o.a]||0)+o.p[0];console.log(out.length,'lanços',Object.entries(sum).map(([k,v])=>k+' '+v.toFixed(2)).join(', '));
