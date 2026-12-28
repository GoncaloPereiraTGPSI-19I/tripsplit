(() => {
const $ = id => document.getElementById(id);
const eur = x => x.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR' });
const dec = (x, n = 1) => x.toLocaleString('pt-PT', { maximumFractionDigits: n });
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const num = s => { const t = String(s).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? +t : NaN; };
const dur = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : ''}` : `${m} min`; };
const isoLocal = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

// ---------- estado guardado neste navegador ----------
const CHAVE = 'custo-viagem-1';
const base = { carros: [{ id: 1, nome: 'O meu carro', comb: 'gasolina', consumo: 6.5, consumoAE: null, classe: 1 }], carro: 1, pessoas: 1, hora: 10, volta: false, precos: {}, recentes: [] };
let st = base;
try { st = { ...base, ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch { }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch { } };
const carro = () => st.carros.find(c => c.id === st.carro) || st.carros[0];

// ---------- preços dos combustíveis (DGEG) ----------
const DGEG = { gasolina: 3201, gasoleo: 2101, gpl: 1120 };
const RESERVA = { gasolina: 1.845, gasoleo: 1.917, gpl: null, eletrico: 0.2 }; // médias de dezembro de 2026
let oficial = {}; try { oficial = JSON.parse(localStorage.getItem(CHAVE + '-dgeg')) || {}; } catch { }
async function lerPrecos() {
  const hoje = new Date(), antes = new Date(hoje - 10 * 864e5);
  await Promise.all(Object.entries(DGEG).map(async ([c, id]) => {
    for (let n = 0; n < 2; n++) try {
      const r = await fetch(`https://precoscombustiveis.dgeg.gov.pt/api/PrecoComb/PMD?idsTiposComb=${id}&dataIni=${isoLocal(antes)}&dataFim=${isoLocal(hoje)}`);
      const u = (await r.json()).resultado.sort((a, b) => a.Data < b.Data ? -1 : 1).at(-1);
      const valor = num(u.PrecoMedio.replace('€', ''));
      if (valor > 0) oficial[c] = { valor, data: u.Data };
      break;
    } catch { await new Promise(f => setTimeout(f, 1500)); }
  }));
  try { localStorage.setItem(CHAVE + '-dgeg', JSON.stringify(oficial)); } catch { }
  mostrarPreco(); recalcular();
}
// O preço escrito à mão vale para esse combustível até ser apagado.
const precoDe = c => st.precos[c] ?? oficial[c]?.valor ?? RESERVA[c];
function mostrarPreco() {
  mostrarLinhaCarro();
  const c = carro().comb, p = precoDe(c), o = oficial[c];
  if (document.activeElement !== $('preco')) $('preco').value = p == null ? '' : dec(p, 3);
  $('preco-nota').textContent = st.precos[c] != null ? (o ? `Preço seu. Média nacional: ${dec(o.valor, 3)} €. Apague para a usar.` : 'Preço seu.')
    : c === 'eletrico' ? 'Valor de exemplo para carregar em casa. Escreva o que paga por kWh.'
    : o ? `Média nacional da DGEG em ${new Date(o.data + 'T12:00').toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}.`
    : p == null ? 'Escreva o preço por litro.' : 'Média de dezembro de 2026. Não foi possível obter o preço de hoje.';
}

// ---------- formulário ----------
const COMB = { gasolina: 'Gasolina 95', gasoleo: 'Gasóleo', gpl: 'GPL', eletrico: 'Elétrico' };
function mostrarFichas() {
  $('carros').innerHTML = st.carros.map(x => `<button type="button" data-id="${x.id}" aria-pressed="${x === carro()}">${esc(x.nome || 'Sem nome')}</button>`).join('') + '<button type="button" data-id="novo">+ Novo carro</button>';
}
function mostrarLinhaCarro() {
  const c = carro(), p = precoDe(c.comb), e = c.comb === 'eletrico';
  $('carro-nome').textContent = c.nome || 'Sem nome';
  $('carro-info').textContent = [COMB[c.comb], c.consumo ? `${dec(c.consumo)} ${e ? 'kWh' : 'L'}/100 km` : 'falta o consumo', p ? `${dec(p, 3)} €/${e ? 'kWh' : 'L'}` : 'falta o preço'].join(', ');
}
function mostrarCarro() {
  const c = carro(); mostrarFichas();
  $('nome').value = c.nome; $('comb').value = c.comb; $('classe').value = c.classe;
  $('consumo').value = c.consumo ? dec(c.consumo) : ''; $('consumoAE').value = c.consumoAE ? dec(c.consumoAE) : '';
  $('apagar').hidden = st.carros.length < 2; mostrarUnidades(); mostrarPreco();
}
function mostrarUnidades() {
  const e = carro().comb === 'eletrico';
  document.querySelectorAll('.un').forEach(x => x.textContent = e ? 'kWh' : 'L'); document.querySelectorAll('.un2').forEach(x => x.textContent = e ? 'kWh' : 'litro');
}
function mostrarPessoas() {
  document.querySelectorAll('.pessoas').forEach(o => o.textContent = st.pessoas);
  document.querySelectorAll('[data-p]').forEach(b => b.disabled = st.pessoas + +b.dataset.p < 1 || st.pessoas + +b.dataset.p > 9);
}
const mudou = () => { guardar(); mostrarLinhaCarro(); recalcular(); };
$('abrir-carro').onclick = () => { mostrarCarro(); $('dlg-carro').showModal(); };
$('dlg-carro').onclick = e => { if (e.target === $('dlg-carro')) $('dlg-carro').close(); };
$('carros').onclick = e => {
  const id = e.target.dataset.id; if (!id) return;
  if (id === 'novo') { const n = Math.max(...st.carros.map(c => c.id)) + 1; st.carros.push({ ...carro(), id: n, nome: `Carro ${n}` }); st.carro = n; } else st.carro = +id;
  mostrarCarro(); mudou(); if (id === 'novo') $('nome').select();
};
$('apagar').onclick = () => { if (!confirm(`Apagar "${carro().nome}"?`)) return; st.carros = st.carros.filter(c => c !== carro()); st.carro = st.carros[0].id; mostrarCarro(); mudou(); };
$('nome').oninput = e => { carro().nome = e.target.value; mostrarFichas(); mostrarLinhaCarro(); guardar(); };
$('comb').onchange = e => {
  const c = carro(), era = c.comb === 'eletrico'; c.comb = e.target.value;
  if (era !== (c.comb === 'eletrico')) { c.consumo = era ? 6.5 : 17; c.consumoAE = null; }
  mostrarCarro(); mudou();
};
$('classe').onchange = e => { carro().classe = +e.target.value; mudou(); };
$('consumo').oninput = e => { carro().consumo = num(e.target.value) || null; mudou(); };
$('consumoAE').oninput = e => { carro().consumoAE = num(e.target.value) || null; mudou(); };
$('preco').oninput = e => { const c = carro().comb, n = num(e.target.value); if (!e.target.value.trim()) delete st.precos[c]; else if (n > 0) st.precos[c] = n; mostrarPreco(); mudou(); };
$('preco').onblur = () => setTimeout(mostrarPreco);
$('hora').oninput = e => { const n = num(e.target.value); if (n >= 0) { st.hora = n; notaHora(); mudou(); } };
const notaHora = () => { $('hora-nota').textContent = `Demorar mais uma hora só compensa se poupar pelo menos ${eur(st.hora)} no total.`; };
$('volta').onchange = e => { st.volta = e.target.checked; mudou(); };
$('data').onchange = recalcular;
document.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { st.pessoas = Math.min(9, Math.max(1, st.pessoas + +b.dataset.p)); mudou(); mostrarPessoas(); } });

// ---------- procura de locais (Photon) ----------
const locais = { de: null, para: null };
async function procurarLocal(q, signal) {
  const r = await fetch(`https://photon.komoot.io/api/?limit=12&bbox=-9.6,36.9,-6.1,42.2&lat=39.6&lon=-8.2&zoom=6&q=${encodeURIComponent(q)}`, { signal });
  const vistos = new Set();
  return (await r.json()).features.filter(f => f.properties.countrycode === 'PT').map(f => {
    const p = f.properties, rua = p.street && p.street !== p.name ? p.street : '';
    const nome = [p.name || rua || p.city, !p.name && p.housenumber].filter(Boolean).join(' ');
    const zona = [...new Set([p.name ? rua : '', p.locality, p.city, p.county].filter(x => x && x !== nome))].slice(0, 3).join(', ');
    return { nome, zona, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] };
  }).filter(l => { const k = l.nome + l.zona; return l.nome && !vistos.has(k) && vistos.add(k); }).slice(0, 6);
}
function autocompletar(id) {
  const inp = $(id), ul = $(id + '-lista'); let ops = [], idx = -1, tempo, ctl;
  const fechar = () => { ul.hidden = true; idx = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const escolher = l => { ctl?.abort(); clearTimeout(tempo); locais[id] = l; inp.value = l.nome; fechar(); desenharPontos(); };
  const pintar = () => {
    ul.innerHTML = ops.map((l, i) => `<li role="option" id="${id}-${i}" aria-selected="${i === idx}">${esc(l.nome)}<small>${esc(l.zona)}</small></li>`).join('');
    ul.hidden = !ops.length; inp.setAttribute('aria-expanded', String(!!ops.length));
    if (idx >= 0) inp.setAttribute('aria-activedescendant', `${id}-${idx}`);
  };
  inp.oninput = () => {
    locais[id] = null; clearTimeout(tempo); ctl?.abort(); const q = inp.value.trim(); if (q.length < 3) return fechar();
    tempo = setTimeout(async () => { ctl = new AbortController(); try { ops = await procurarLocal(q, ctl.signal); idx = -1; if (document.activeElement === inp) pintar(); } catch { } }, 250);
  };
  inp.onkeydown = e => {
    if (ul.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length; pintar(); }
    else if (e.key === 'Enter') { e.preventDefault(); escolher(ops[Math.max(0, idx)]); }
    else if (e.key === 'Escape') fechar();
  };
  ul.onmousedown = e => { e.preventDefault(); const li = e.target.closest('li'); if (li) escolher(ops[+li.id.split('-').pop()]); };
  inp.onblur = () => setTimeout(fechar, 100);
}
autocompletar('de'); autocompletar('para');
$('trocar').onclick = () => { [locais.de, locais.para] = [locais.para, locais.de];[$('de').value, $('para').value] = [$('para').value, $('de').value]; desenharPontos(); };
$('gps').onclick = () => {
  if (!navigator.geolocation) return erro('Este navegador não dá a localização. Escreva a partida.');
  navigator.geolocation.getCurrentPosition(p => { locais.de = { nome: 'A minha localização', lat: p.coords.latitude, lon: p.coords.longitude }; $('de').value = locais.de.nome; locais.de.gps = true; erro(''); desenharPontos(); },
    () => erro('Não foi possível obter a sua localização. Escreva a partida.'), { timeout: 10000 });
};
const erro = t => { $('erro').textContent = t; };

// ---------- mapa ----------
const mapa = L.map('mapa', { zoomSnap: .25, zoomControl: false }).setView([39.6, -8.1], 6.5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
const camPontos = L.layerGroup().addTo(mapa), camRotas = L.layerGroup().addTo(mapa);
const corDe = p => getComputedStyle(document.documentElement).getPropertyValue('--' + p).trim();
function desenharPontos() {
  camPontos.clearLayers();
  for (const [k, cor] of [['de', '#16202c'], ['para', '#b3261e']]) if (locais[k]) L.circleMarker([locais[k].lat, locais[k].lon], { radius: 8, color: '#fff', weight: 3, fillColor: cor, fillOpacity: 1 }).bindTooltip(esc(locais[k].nome)).addTo(camPontos);
}
function desenharRotas(ajustar) {
  camRotas.clearLayers();
  const ordem = resultado.opcoes.map((o, i) => [o, i]).sort((a, b) => (a[1] === sel) - (b[1] === sel));
  for (const [o, i] of ordem) {
    const ativo = i === sel;
    if (ativo) L.polyline(o.r.pts, { color: '#fff', weight: 9, interactive: false }).addTo(camRotas);
    L.polyline(o.r.pts, { color: corDe(o.papeis[0]), weight: ativo ? 6 : 4, opacity: ativo ? 1 : .55 }).on('click', () => { sel = i; mostrar(); }).addTo(camRotas);
  }
  if (ajustar) mapa.fitBounds(L.latLngBounds(resultado.opcoes.flatMap(o => o.r.pts)), { padding: [24, 24] });
}

if (matchMedia('(min-width:900px)').matches) L.control.zoom({ position: 'bottomright', zoomInTitle: 'Aproximar', zoomOutTitle: 'Afastar' }).addTo(mapa);
new ResizeObserver(() => mapa.invalidateSize()).observe($('mapa'));

// ---------- vistas (o botão de voltar do telemóvel regressa à viagem) ----------
function vista(v) {
  document.body.dataset.vista = v; mapa.invalidateSize();
  document.querySelector('.painel').scrollTop = 0; scrollTo(0, 0);
}
history.scrollRestoration = 'manual';
addEventListener('popstate', e => vista(e.state?.v === 'resultado' && resultado ? 'resultado' : 'viagem'));
$('alterar').onclick = () => history.state?.v === 'resultado' ? history.back() : vista('viagem');
function mostrarRecentes() {
  $('recentes').hidden = !st.recentes.length;
  $('recentes').innerHTML = st.recentes.map((x, i) => `<button type="button" data-r="${i}">${esc(x.de.nome)} – ${esc(x.para.nome)}</button>`).join('');
}
$('recentes').onclick = e => { const x = st.recentes[e.target.dataset.r]; if (!x) return; locais.de = x.de; locais.para = x.para; $('de').value = x.de.nome; $('para').value = x.para.nome; desenharPontos(); $('form').requestSubmit(); };

// ---------- cálculo ----------
let dados = null, resultado = null, sel = 0, ctl = null, sentido = null;
const memoria = new Map();
function valores() {
  const c = carro();
  return { consumo: c.consumo, consumoAE: c.consumoAE, preco: precoDe(c.comb), classe: c.classe, pessoas: st.pessoas, idaVolta: st.volta, valorHora: st.hora, ano: +$('data').value.slice(0, 4) || new Date().getFullYear() };
}
const falta = v => !(v.consumo > 0) ? 'Escreva o consumo do carro, por exemplo 6,5.' : !(v.preco > 0) ? 'Escreva o preço do combustível.' : '';
$('form').onsubmit = async e => {
  e.preventDefault(); erro('');
  const f = falta(valores()); if (f) return erro(f);
  const b = $('calcular'); b.disabled = true; b.textContent = 'A comparar caminhos…';
  try {
    for (const k of ['de', 'para']) if (!locais[k]) {
      const q = $(k).value.trim(); if (!q) { $(k).focus(); return erro(k === 'de' ? 'Indique de onde parte.' : 'Indique para onde vai.'); }
      const [l] = await procurarLocal(q); if (!l) { $(k).focus(); return erro(`Não encontrámos "${q}" em Portugal continental.`); }
      locais[k] = l; $(k).value = l.nome;
    }
    desenharPontos();
    const { de, para } = locais;
    if (Math.abs(de.lat - para.lat) + Math.abs(de.lon - para.lon) < .002) return erro('A partida e o destino são o mesmo local.');
    ctl?.abort(); ctl = new AbortController();
    const chave = [de.lat, de.lon, para.lat, para.lon].join();
    const d = memoria.get(chave) || await Calculo.procurar(de, para, ctl.signal);
    if (!d.incompleto && !d.reserva) memoria.set(chave, d);
    dados = d; sentido = { de: de.nome, para: para.nome, gps: !!(de.gps || para.gps) };
    resultado = Calculo.escolher(dados.percursos, valores());
    sel = resultado.opcoes.findIndex(o => o.papeis.includes('equilibrada'));
    st.recentes = [{ de, para }, ...st.recentes.filter(x => x.de.nome + x.para.nome !== de.nome + para.nome)].slice(0, 4); guardar(); mostrarRecentes();
    $('trajeto').textContent = `${de.nome} – ${para.nome}`;
    if (history.state?.v !== 'resultado') history.pushState({ v: 'resultado' }, '');
    vista('resultado'); mostrar(true); $('trajeto').focus({ preventScroll: true });
  } catch (x) {
    if (x.name !== 'AbortError') erro(x.codigo ? 'Não há caminho de carro entre estes dois locais.' : 'O serviço de percursos não respondeu. Veja a ligação à internet e tente de novo dentro de um minuto.');
  } finally { b.disabled = false; b.textContent = 'Ver quanto custa'; }
};
function recalcular() {
  if (!dados) return;
  const v = valores(); if (falta(v)) return;
  const papel = resultado.opcoes[sel]?.papeis[0], pts = resultado.opcoes[sel]?.r.pts;
  resultado = Calculo.escolher(dados.percursos, v);
  sel = Math.max(0, resultado.opcoes.findIndex(o => o.r.pts === pts), resultado.opcoes.findIndex(o => o.papeis.includes(papel) && !resultado.opcoes.some(q => q.r.pts === pts)));
  mostrar();
}

// ---------- resultados ----------
const NOMES = { rapida: 'rápida', equilibrada: 'equilibrada', barata: 'barata' };
const titulo = o => o.papeis[0] === 'outra' ? 'Alternativa' : dados.reserva && resultado.opcoes.length === 1 ? 'Caminho encontrado'
  : 'Mais ' + o.papeis.map(p => NOMES[p]).join(o.papeis.length > 2 ? ', ' : ' e ').replace(/, (?=[^,]*$)/, ' e ');
const via = n => `<span class="via ${n.match(/^[A-Z]+/)[0]}">${esc(n)}</span>`;
function comparar(r, ref) { // r face à mais rápida
  const p = ref.total - r.total, t = r.segTotal - ref.segTotal, demora = t >= 60 ? `demora mais ${dur(t)}` : 'demora o mesmo';
  return p >= .01 ? `Poupa ${eur(p)} e ${demora}` : p <= -.01 ? `Custa mais ${eur(-p)} e ${demora}` : `Custa o mesmo e ${demora}`;
}
function conselho({ rapida: r, barata: b, equilibrada: q, opcoes }) {
  if (dados.reserva && opcoes.length === 1) return 'Desta vez só foi possível obter um caminho, sem outros para comparar.';
  const min = x => x.charAt(0).toLowerCase() + x.slice(1);
  if (r === b) return 'Neste trajeto, o caminho mais rápido é também o mais barato.';
  if (q === r) return `A mais rápida compensa. A mais barata ${min(comparar(b, r))}.`;
  if (q === b) return `A mais barata compensa: face à mais rápida, ${min(comparar(b, r))}.`;
  return `Face à mais rápida, a mais equilibrada ${min(comparar(q, r))}.`;
}
function mostrar(ajustar) {
  const { opcoes } = resultado, v = valores();
  const avisos = [];
  if (v.ano >= 2027) avisos.push('Portagens de 2027 estimadas: preços de 2026 mais a subida prevista de 3,83 % nas autoestradas e 3,63 % nas pontes do Tejo.');
  if (dados.reserva) avisos.push('O serviço principal não respondeu. Estes são só os caminhos mais rápidos: pode haver opções mais baratas ou sem portagens. Tente de novo dentro de um minuto.');
  else if (dados.incompleto) avisos.push('Parte da procura falhou, por isso pode faltar algum caminho. Volte a calcular para tentar de novo.');
  const linhas = opcoes.map((o, i) => `<button type="button" class="op ${o.papeis[0]}" data-i="${i}" aria-pressed="${i === sel}"><span class="n">${titulo(o)}</span><span class="e">${eur(o.r.total)}</span><small>${dur(o.r.segTotal)}, ${dec(o.r.kmTotal, 0)} km</small><small>${o.r.portagens ? eur(o.r.portagens) + ' em portagens' : 'sem portagens'}</small></button>`).join('');
  const abertos = new Set([...document.querySelectorAll('.conta details[open]')].map(d => d.dataset.a)), at = document.activeElement?.dataset || {};
  const foco = at.i != null ? `.op[data-i="${at.i}"]` : at.p && $('resultado').contains(document.activeElement) ? `#resultado [data-p="${at.p}"]` : '';
  $('resultado').innerHTML = `<p class="conselho">${conselho(resultado)}</p>${avisos.map(a => `<p class="aviso">${a}</p>`).join('')}<div class="opcoes" role="group" aria-label="Caminhos">${linhas}</div>${detalhe(opcoes[sel], v)}`;
  document.querySelectorAll('.op').forEach(b => b.onclick = () => { sel = +b.dataset.i; mostrar(); });
  document.querySelectorAll('.conta details').forEach(d => d.open = abertos.has(d.dataset.a));
  if (foco) document.querySelector(foco)?.focus({ preventScroll: true });
  $('copiar').onclick = partilhar; mostrarPessoas(); desenharRotas(ajustar);
}
const v_nome = () => carro().comb === 'eletrico' ? 'Eletricidade' : 'Combustível';
function grupos(lancos) { const g = []; for (const l of lancos) { const k = l.b ? l.n : l.a; let u = g.find(x => x.k === k); if (!u) g.push(u = { k, a: l.a, ponte: l.b, ls: [], total: 0 }); u.ls.push(l); u.total += l.valor; } return g; }
function detalhe(o, v) {
  const r = o.r, un = carro().comb === 'eletrico' ? 'kWh' : 'litros', t = Math.max(r.total, .01);
  const port = grupos(r.pagos).map(g => `<details data-a="${g.k}"><summary>${via(g.a)}${g.ponte ? esc(g.k) : g.ls.length > 1 ? `${g.ls.length} lanços` : '1 lanço'}<b>${eur(g.total)}</b></summary><ul>${g.ls.map(l => `<li><span>${esc(l.n)}</span><span>${eur(l.valor)}</span></li>`).join('')}</ul></details>`).join('');
  return `<section class="conta ${o.papeis[0]}" aria-label="Conta do caminho escolhido">
  <div class="cada"><p>${v.pessoas > 1 ? 'Cada pessoa paga' : 'Total da viagem'}<strong>${eur(r.porPessoa)}</strong></p>
    <div class="passo" role="group" aria-label="Pessoas a dividir a conta"><button type="button" data-p="-1" aria-label="Menos uma pessoa">−</button><output class="pessoas"></output><button type="button" data-p="1" aria-label="Mais uma pessoa">+</button></div></div>
  <div class="barra" aria-hidden="true"><i style="width:${r.portagens / t * 100}%"></i><i style="width:${r.combustivel / t * 100}%"></i></div>
  <div class="valores"><span>Portagens<b>${eur(r.portagens)}</b></span><span>${v_nome()}<b>${eur(r.combustivel)}</b></span></div>
  <p class="nota">${dec(r.litros)} ${un} a ${dec(v.preco, 3)} €.${v.idaVolta ? ' Ida e volta pelo mesmo caminho; as pontes de Lisboa só se pagam para norte.' : ''}</p>
  <div class="acoes"><a target="_blank" rel="noopener" href="${esc(google(r))}">Google Maps</a><a target="_blank" rel="noopener" href="${esc(waze(r.pts.at(-1)))}">Waze</a><button type="button" id="copiar">Partilhar conta</button></div>
  ${etapasWaze(r)}
  <h3>Caminho a seguir</h3><div class="vias">${r.estradas.map(e => `<span>${via(e.nome)}${dec(e.km, 0)} km</span>`).join('') || 'Estradas locais'}</div>
  <p class="nota">O Google Maps recebe três pontos do caminho. Confirme as estradas antes de arrancar.</p>
  ${port ? `<h3>Portagens</h3>${port}` : ''}</section>`;
}
function pontos(r) { // três pontos do caminho, a 25, 50 e 75 % da distância
  const p = r.pts, ac = [0]; for (let i = 1; i < p.length; i++) ac.push(ac[i - 1] + mapa.distance(p[i - 1], p[i]));
  return [.25, .5, .75].map(f => p[ac.findIndex(x => x >= ac.at(-1) * f)]);
}
function google(r, semPartida) {
  const p = r.pts;
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: 1, ...(semPartida ? {} : { origin: p[0].join(',') }), destination: p.at(-1).join(','), waypoints: pontos(r).map(x => x.join(',')).join('|'), travelmode: 'driving' });
}
// O Waze só aceita um destino por link e escolhe ele próprio o caminho.
const waze = p => 'https://waze.com/ul?' + new URLSearchParams({ ll: p.join(','), navigate: 'yes' });
function etapasWaze(r) {
  const et = [...pontos(r), r.pts.at(-1)];
  return `<details data-a="waze"><summary>Seguir este caminho no Waze</summary>
  <p class="nota">O Waze escolhe sempre o seu próprio caminho até ao destino. ${r.portagens ? 'Para se aproximar deste, abra uma etapa de cada vez.' : 'Este não tem portagens: ligue "Evitar portagens" nas definições do Waze ou abra uma etapa de cada vez.'} Ao volante, peça a um passageiro ou pare para mudar de etapa.</p>
  <div class="etapas">${et.map((p, i) => `<a target="_blank" rel="noopener" href="${esc(waze(p))}">${i < 3 ? `Etapa ${i + 1}, até ao km ${dec(r.km * (i + 1) / 4, 0)}` : `Etapa 4, até ${esc(sentido.para)}`}</a>`).join('')}</div></details>`;
}
async function partilhar(e) {
  const o = resultado.opcoes[sel], r = o.r, v = valores(), b = e.currentTarget;
  const t = `${sentido.de} – ${sentido.para}${v.idaVolta ? ' (ida e volta)' : ''}, ${dur(r.segTotal)}, ${dec(r.kmTotal, 0)} km\nCaminho: ${r.estradas.map(x => x.nome).join(', ')}\nPortagens: ${eur(r.portagens)}\n${v_nome()}: ${eur(r.combustivel)}\nTotal: ${eur(r.total)}${v.pessoas > 1 ? `\nPor pessoa (${v.pessoas}): ${eur(r.porPessoa)}` : ''}\n\nGoogle Maps (este caminho): ${google(r, sentido.gps)}\nWaze (só o destino): ${waze(r.pts.at(-1))}`;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: t }); return; } catch (x) { if (x.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(t); b.textContent = 'Conta copiada'; } catch { b.textContent = 'Não foi possível copiar'; }
  setTimeout(() => b.textContent = 'Partilhar conta', 2000);
}

$('data').value = isoLocal(new Date()); $('volta').checked = st.volta; $('hora').value = dec(st.hora);
mostrarCarro(); mostrarPessoas(); mostrarRecentes(); notaHora(); lerPrecos();
if (history.state?.v) history.replaceState(null, '');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
