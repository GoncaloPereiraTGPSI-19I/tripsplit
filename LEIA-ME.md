# TripSplit

Compara caminhos de carro em Portugal continental: tempo, portagens, combustível e custo por pessoa.

**Abrir:** duplo clique em `iniciar.cmd` (precisa do Node.js e de internet).

## Atualizar as portagens todos os anos
Os preços estão em `tools/build-tolls.mjs`, por autoestrada e lanço (classe 1 e classe 2). Depois de os mudar:

    node tools/build-tolls.mjs
    node tools/verificar-lancos.mjs

Em `app/calculo.js`, `PREVISAO_2027` aplica a subida prevista às viagens de 2027. Ao pôr os preços oficiais de 2027, apague essa estimativa.

## Fontes
Portagens: IMT (tabela de 2026), Ascendi, calculador da Infraestruturas de Portugal (A8 em Leiria, A19, A28 e A33; estes valores foram lidos através do simula.pt).
Combustível: DGEG, preço médio diário. Mapas, percursos e moradas: OpenStreetMap, Valhalla, OSRM, Photon.
