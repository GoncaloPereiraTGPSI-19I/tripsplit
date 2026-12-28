// Compara o cálculo com valores oficiais de 2026 em percursos reais: node tools/testar.mjs
// As respostas ficam em tools/cache: repetir o teste é imediato e não volta a pedir ao serviço público (apagar a pasta para renovar).
import fs from 'fs';import {createHash} from 'crypto';
const dir=new URL('./cache/',import.meta.url);fs.mkdirSync(dir,{recursive:true});const real=globalThis.fetch;let vez=Promise.resolve();
globalThis.fetch=async(u,o)=>{const f=new URL(createHash('md5').update(o.body).digest('hex')+'.json',dir);
 if(fs.existsSync(f))return new Response(fs.readFileSync(f));
 const minha=vez.then(()=>new Promise(r=>setTimeout(r,700)));vez=minha;await minha; // no máximo ~1 pedido por segundo
 const r=await real(u,{...o,signal:AbortSignal.timeout(20000)});const t=await r.text();if(r.ok)fs.writeFileSync(f,t);return new Response(t,{status:r.status})};
await import('../app/portagens.js');await import('../app/calculo.js');
const P={Lisboa:[38.7223,-9.1393],Porto:[41.1496,-8.611],Faro:[37.0194,-7.9322],Braga:[41.5454,-8.4265],Coimbra:[40.2056,-8.4196],Evora:[38.5714,-7.9135],Viana:[41.6932,-8.8329],Cascais:[38.6979,-9.4215],Setubal:[38.5244,-8.8882],Leiria:[39.7436,-8.8071],Guarda:[40.5373,-7.2676],Guimaraes:[41.4425,-8.2918],Montijo:[38.7067,-8.9739],VilaReal:[41.3006,-7.7441],Aveiro:[40.6405,-8.6538],Elvas:[38.8815,-7.1628]};
const p=n=>({lat:P[n][0],lon:P[n][1]});
const v={consumo:6.5,preco:1.845,classe:1,pessoas:1,ano:2026,valorHora:10};
const pares=(process.argv[2]?[process.argv[2].split('-')]:[['Lisboa','Porto'],['Lisboa','Faro'],['Faro','Lisboa'],['Porto','Braga'],['Lisboa','Elvas'],['Porto','Viana'],['Montijo','Lisboa'],['Lisboa','Montijo'],['Braga','Guimaraes'],['Lisboa','Leiria'],['Porto','VilaReal']]);
async function um([a,b]){const {percursos,incompleto}=await Calculo.procurar(p(a),p(b));const e=Calculo.escolher(percursos,v);
 const L=[];L.push(`\n${a} → ${b} (${percursos.length} percursos${incompleto?', incompleto':''})`);
 for(const o of e.opcoes){const m={};o.r.pagos.forEach(l=>m[l.a]=(m[l.a]||0)+l.valor);
  L.push([' ',o.papeis.join('+').padEnd(26),(o.r.seg/60).toFixed(0).padStart(4)+'min',o.r.km.toFixed(0)+'km AE'+o.r.kmAE.toFixed(0),'port',o.r.portagens.toFixed(2),'comb',o.r.combustivel.toFixed(2),'=',o.r.total.toFixed(2),JSON.stringify(m),o.r.estradas.map(x=>x.nome).join('>')].join(' '))}
 console.log(L.join('\n'))}
// três percursos de cada vez, para acabar depressa sem sobrecarregar o serviço público
const fila=[...pares];await Promise.all([0,1,2].map(async()=>{for(let x;x=fila.shift();)await um(x).catch(e=>{console.log(x.join(' → '),'ERRO',e.message);process.exitCode=1})}));
