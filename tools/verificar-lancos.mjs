// Totais oficiais (soma dos lanços 2026) comparados com o percurso mais rápido do OSRM.
await import('../app/portagens.js');await import('../app/calculo.js');
const T=[['Porto-Braga',-8.611,41.1496,-8.4265,41.5454,'3.20+0.25+0.40',3.85],['Braga-Porto',-8.4265,41.5454,-8.611,41.1496,'igual',3.85],['Elvas-Lisboa',-7.1628,38.8815,-9.1393,38.7223,'A6 15.15 + A2 3.95 + ponte',null],['Porto-Valença',-8.611,41.1496,-8.6420,42.0282,'A3 10.20',10.2],['Lisboa-Cascais',-9.1393,38.7223,-9.4215,38.6979,'A5 2.50',2.5],['Porto-Amarante',-8.611,41.1496,-8.0786,41.2727,'A4 4.75',4.75],['Lisboa-Leiria A8',-9.1650,38.7800,-8.8071,39.7436,'',null],['Coimbra-Figueira',-8.45,40.25,-8.8600,40.1500,'A14 2.90',2.9]];
const um=async([n,a,b,c,d,nota,esp])=>{const j=await(await fetch(`https://router.project-osrm.org/route/v1/driving/${a},${b};${c},${d}?overview=full&geometries=geojson`,{signal:AbortSignal.timeout(20000)})).json();
 const l=Calculo.lancosDoPercurso(j.routes[0].geometry.coordinates.map(p=>[p[1],p[0]]));const m={};let s=0;for(const x of l){if(x.b&&!x.norte)continue;m[x.a]=+((m[x.a]||0)+x.p[0]).toFixed(2);s+=x.p[0]}
 console.log(esp==null?'  ?':Math.abs(s-esp)<.005?' OK':'DIF',n,s.toFixed(2),'esperado',esp??'-',nota,JSON.stringify(m))};
const f=[...T];await Promise.all([0,1].map(async()=>{for(let x;x=f.shift();)await um(x).catch(e=>console.log('ERRO',x[0],e.message))}));
