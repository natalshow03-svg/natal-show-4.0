# Natal Show 2026 — A 1ª Gincana em Família

Sistema web sincronizado em tempo real para condução do **Natal Show 2026** (*A Noite é Nossa*), integrando Painel Administrativo, Tela Pública para Smart TV e Portal Autenticado do Quiz.

## Acessos do Sistema

- **Painel Administrativo (`/`)**: exige login Google autorizado (`natalshow03@gmail.com` ou UID ativo em `admins/{uid}`).
- **Smart TV (`?tv=1`)**: tela pública em tempo real para apresentação das atrações, regulamento, elenco, pontuação parcial, provas ao vivo, ranking e tela de espera.
- **Portal do Participante (`?participar=1`)**: acesso autenticado para o Quiz de Conhecimentos com conta Google e PIN pessoal único por participante (ou QR/link individual `?participar=1&pid=...&code=...`).

## Programação Oficial (13 Quadros)

1. Karaokê Show
2. Continue Cantando
3. Dança Congelante
4. Quiz de Conhecimentos
5. Caixa Misteriosa
6. Jogo dos Pontinhos
7. Quem Conhece Quem?
8. Artista Misterioso
9. Bomba Relógio de Natal
10. Sinuca
11. Amigo Secreto (confraternização sem pontuação)
12. Momento do Coração (quadro especial sem pontuação)
13. Grande Campeão (teleprompter e revelação oficial preservando empates)

## Segurança e Regras

- O apresentador **Marcos Trindade** é excluído automaticamente de todos os sorteios competitivos e do ranking.
- O ranking geral inclui todos os participantes competitivos ativos (inclusive com 0 pontos) e preserva empates sem desempate adicional.
- As respostas e gabaritos do Quiz permanecem protegidos no Firestore e são liberados somente na apuração final da 30ª pergunta.
