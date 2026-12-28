// Motor de cálculo: percursos (Valhalla/OpenStreetMap), portagens por lanço e combustível.
globalThis.Calculo = (() => {
  const VALHALLA = 'https://valhalla1.openstreetmap.de/route';
  // Atualização prevista para 2027 (autoestradas 3,83 %, pontes 3,63 %), ainda sem tabelas oficiais.
  const PREVISAO_2027 = { via: 1.0383, ponte: 1.0363 };

  function descodificar(str) { // polyline com 6 casas decimais
    const pts = []; let i = 0, lat = 0, lon = 0;
    const ler = () => { let r = 0, s = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
    while (i < str.length) { lat += ler(); lon += ler(); pts.push([lat / 1e6, lon / 1e6]); }
    return pts;
  }

  // Um lanço conta quando o percurso passa pelo seu ponto de deteção no mesmo sentido.
  const PASSO = 0.02, grelha = new Map();
  const cel = (a, b) => Math.floor(a / PASSO) + ':' + Math.floor(b / PASSO);
  PORTAGENS.forEach((p, id) => p.s.forEach(([lat, lon, rumo]) => {
    for (const da of [-1, 0, 1]) for (const db of [-1, 0, 1]) {
      const k = cel(lat + da * PASSO, lon + db * PASSO);
      if (!grelha.has(k)) grelha.set(k, []);
      grelha.get(k).push({ id, lat, lon, rumo });
    }
  }));
  function lancosDoPercurso(pts) {
    const vistos = new Map();
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      const kx = 111200 * Math.cos(a[0] * Math.PI / 180), ky = 111200;
      const dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky, L2 = dx * dx + dy * dy;
      if (L2 < 0.01) continue;
      const passos = Math.max(1, Math.ceil(Math.sqrt(L2) / 1500)), cels = new Set();
      for (let s = 0; s <= passos; s++) cels.add(cel(a[0] + (b[0] - a[0]) * s / passos, a[1] + (b[1] - a[1]) * s / passos));
      for (const c of cels) for (const q of grelha.get(c) || []) {
        if (vistos.has(q.id)) continue;
        const px = (q.lon - a[1]) * kx, py = (q.lat - a[0]) * ky;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2));
        if (Math.hypot(px - t * dx, py - t * dy) > 35) continue;
        const rumo = Math.atan2(dx, dy) * 180 / Math.PI;
        if (Math.abs(((rumo - q.rumo + 540) % 360 + 360) % 360 - 180) > 30) continue;
        vistos.set(q.id, { ...PORTAGENS[q.id], norte: q.rumo < 90 || q.rumo > 270 });
      }
    }
    return [...vistos.values()];
  }

  const REF = /^(A|IP|IC|VCI|EN|N|ER|R|EM|M|CM) ?\d+(-\d+)?$/;
  const PRIOR = r => ['A', 'IC', 'IP', 'EN', 'N', 'ER', 'R'].indexOf(r.match(/^[A-Z]+/)[0]) + 1 || 9;
  function estradas(manobras) {
    const lista = [];
    for (const m of manobras) {
      const refs = (m.street_names || []).concat(m.begin_street_names || []).filter(n => REF.test(n)).sort((a, b) => PRIOR(a) - PRIOR(b));
      const nome = refs[0]?.replace(/^([A-Z]+) ?/, '$1').replace(/^N(?=\d)/, 'EN') || null;
      const ult = lista.at(-1);
      if (ult && ult.nome === nome) ult.km += m.length; else lista.push({ nome, km: m.length });
    }
    const boas = lista.filter(e => e.nome && e.km >= 1.5), fim = [];
    for (const e of boas) { const u = fim.at(-1); if (u && u.nome === e.nome) u.km += e.km; else fim.push({ ...e }); }
    return fim;
  }

  function interpretar(trip) {
    const pts = trip.legs.flatMap(l => descodificar(l.shape));
    const man = trip.legs.flatMap(l => l.maneuvers);
    return {
      km: trip.summary.length, seg: trip.summary.time, pts,
      kmAE: man.filter(m => m.highway).reduce((s, m) => s + m.length, 0),
      lancos: lancosDoPercurso(pts), estradas: estradas(man), ferry: !!trip.summary.has_ferry,
    };
  }

  const limite = (sinal, ms) => sinal ? AbortSignal.any([sinal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
  async function pedir(origem, destino, opcoes, alternates, signal) {
    const corpo = {
      locations: [origem, destino].map(p => ({ lat: p.lat, lon: p.lon })), costing: 'auto', alternates,
      costing_options: { auto: { country_crossing_penalty: 7200, toll_booth_cost: 0, toll_booth_penalty: 0, use_ferry: 0.1, ...opcoes } },
      units: 'kilometers', language: 'pt-PT',
    };
    for (let tentativa = 0; ; tentativa++) {
      const r = await fetch(VALHALLA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: limite(signal, 15000) });
      if (r.status === 429 && tentativa < 3) { await new Promise(f => setTimeout(f, 1200 * (tentativa + 1))); continue; }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { codigo: j.error_code });
      return [j.trip, ...(j.alternates || []).map(a => a.trip)].map(interpretar);
    }
  }

  // Serviço de reserva (OSRM): só dá as alternativas mais rápidas, não sabe evitar portagens.
  async function pedirReserva(a, b, signal) {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?alternatives=3&overview=full&geometries=polyline6&steps=true`, { signal: limite(signal, 20000) });
    const j = await r.json();
    if (j.code !== 'Ok') throw Object.assign(new Error(j.message || j.code), { codigo: j.code });
    return j.routes.map(x => {
      const man = x.legs.flatMap(l => l.steps).map(s => ({ length: s.distance / 1000, street_names: (s.ref || '').split(';').map(t => t.trim()).filter(Boolean) }));
      man.forEach(m => m.highway = m.street_names.some(n => /^A ?\d/.test(n)));
      return interpretar({ summary: { length: x.distance / 1000, time: x.duration }, legs: [{ shape: x.geometry, maneuvers: man }] });
    });
  }

  const PEDIDOS = [
    [{ use_tolls: 1 }, 2],
    [{ exclude_tolls: true }, 2],
    [{ use_tolls: 0.35 }, 2],
    [{ use_tolls: 0.15 }, 2],
  ];
  async function procurar(origem, destino, signal) {
    // Um pedido de cada vez, com uma segunda tentativa, para respeitar o serviço público.
    const res = [];
    for (const [o, n] of PEDIDOS) {
      let r;
      for (let t = 0; t < 2; t++) {
        try { r = { ok: await pedir(origem, destino, o, n, signal) }; break; }
        catch (e) {
          if (signal?.aborted) throw new DOMException('cancelado', 'AbortError');
          r = { erro: e }; if (e.codigo || e.name === 'TimeoutError') break;
          await new Promise(f => setTimeout(f, 1000));
        }
      }
      res.push(r);
      if (r.erro && !res.some(x => x.ok)) break; // em baixo: passar logo à reserva
    }
    const todos = res.flatMap(r => r.ok || []);
    const erro = res.find(r => r.erro)?.erro;
    const reserva = !todos.length;
    if (reserva && erro.codigo) throw erro; // o serviço respondeu: não há caminho entre os dois pontos
    // Sem o primeiro pedido não se sabe qual é o caminho mais rápido: a reserva dá-o.
    if (!res[0].ok) todos.push(...await pedirReserva(origem, destino, signal));
    const unicos = [];
    for (const r of todos) {
      const t = r.lancos.map(l => l.a + l.n).sort().join();
      if (!unicos.some(u => u.t === t && Math.abs(u.r.km - r.km) < Math.max(1, r.km * .015) && Math.abs(u.r.seg - r.seg) < Math.max(90, r.seg * .02))) unicos.push({ t, r });
    }
    return { percursos: unicos.map(u => u.r), reserva, incompleto: !reserva && !!erro };
  }

  // v: {consumo, consumoAE|null, preco, classe, pessoas, idaVolta, ano, valorHora}
  function custear(r, v) {
    const cl = v.classe === 2 ? 1 : 0, f = v.idaVolta ? 2 : 1;
    const kmAE = v.consumoAE ? Math.min(r.kmAE, r.km) : 0;
    const litros = ((r.km - kmAE) * v.consumo + kmAE * (v.consumoAE || 0)) / 100 * f;
    const lancos = r.lancos.map(l => {
      const vezes = l.b ? (v.idaVolta || l.norte ? 1 : 0) : f; // pontes: só no sentido sul-norte
      const taxa = v.ano >= 2027 ? (l.b ? PREVISAO_2027.ponte : PREVISAO_2027.via) : 1;
      return { ...l, valor: l.p[cl] * vezes * taxa };
    }).filter(l => l.valor > 0);
    const arred = x => Math.round((x + 1e-9) * 100) / 100;
    const portagens = arred(lancos.reduce((s, l) => s + l.valor, 0));
    const combustivel = arred(litros * v.preco), total = arred(portagens + combustivel);
    return { ...r, kmTotal: r.km * f, segTotal: r.seg * f, litros, pagos: lancos, portagens, combustivel, total, porPessoa: total / v.pessoas };
  }

  function escolher(percursos, v) {
    const c = percursos.map(r => custear(r, v));
    const min = fn => c.reduce((a, b) => fn(b) < fn(a) ? b : a);
    const rapida = min(r => r.segTotal * 1e3 + r.total);
    const barata = min(r => r.total * 1e6 + r.segTotal);
    const custoTempo = r => r.total + r.segTotal / 3600 * v.valorHora;
    const equilibrada = min(custoTempo);
    const opcoes = [];
    for (const [papel, r] of [['rapida', rapida], ['equilibrada', equilibrada], ['barata', barata]]) {
      const ja = opcoes.find(o => o.r === r);
      if (ja) ja.papeis.push(papel); else opcoes.push({ r, papeis: [papel] });
    }
    // Outras opções úteis: nenhuma outra é ao mesmo tempo mais rápida e mais barata.
    const outras = c.filter(r => !opcoes.some(o => o.r === r) && !c.some(o => o !== r && o.segTotal <= r.segTotal && o.total <= r.total))
      .sort((a, b) => custoTempo(a) - custoTempo(b)).slice(0, 2).sort((a, b) => a.segTotal - b.segTotal);
    outras.forEach(r => opcoes.push({ r, papeis: ['outra'] }));
    return { opcoes, rapida, barata, equilibrada };
  }

  return { procurar, escolher, custear, lancosDoPercurso, pedir };
})();
