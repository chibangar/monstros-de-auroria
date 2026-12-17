# Referência: vídeo «Pokémon Ultimate Evolved VOLTOU!» (Canal Curioso GAMER)
https://www.youtube.com/watch?v=oCW8van08gI — 17/12/2026, 10 min, Ep.1 gameplay

## O que é o vídeo
Let's Play do ROM hack «Pokémon Ultimate Evolved» (continuação de «Pokémon Battle
Advanced», jogo fan-made em PT-BR, história 10 anos após FireRed, 3 gerações,
sprites renovados, batalhas mais fluidas).

## Mecânicas extraídas do vídeo
1. Intro com lendário do tempo (Celebi) — história como continuação temporal.
2. Escolha de inicial no início (Cyndaquil no vídeo).
3. Colheita de frutas no ambiente (interagir com plantas dá itens).
4. Sistema de quests: NPCs pedem itens, jogador entrega pedidos («300 quests»).
5. Treinadores-bait: NPCs que parecem inofensivos mas déclham batalha ao falar.
6. Áreas secretas escondidas (atrás de um Pichu no vídeo).
7. Encontros mini-boss em áreas secretas (Abra forte capturável).
8. Estilo de batalha clássico (jogador rejeitou o estilo novo «Advanced»).
9. Tática Smokescreen para fugir/bloquear.
10. Local do professor com Pokémon dele (área de depósito/curiosidade).
11. Batalhas de rival no início.
12. Prémios/dinheiro em jogo (perder dinheiro nos baits).

## Triage para o Monstros de Auroria (monstros 100% originais)
FACTÍVEL (mecânica é neutra em copyright):
- Quests de entrega de itens
- Colheita de frutas/plantas (tile interativo)
- NPCs-bait (flag no diálogo: falar = batalha)
- Áreas secretas + encontros mini-boss (raro/forte)
- Local do professor (NPC especial com monstros)
- Batalhas de rival

NÃO FACTÍVEL (copyright Nintendo — combinado, opção A):
- Pokémon reais, nomes, sprites, Celebi/Cyndaquil/Abra/Pichu, FireRed
- «Todas as gerações» → equivalente: expandir roster original (novas espécies/evoluções)

## Planos de fases propostos
F1 — Colheita de frutas (tile interativo + item no inventário)
F2 — Sistema de quests (NPC pede item → entrega → recompensa)
F3 — NPCs-bait + áreas secretas
F4 — Mini-bosses (encontros raros/fortes)
F5 — Rival + local do professor
Cada fase: implementar → testar (playthrough determinístico tools/playthrough3.js)
→ push para GitHub (compila e publica via Actions).