-- Medição de uso do Acabou o dinheiro? (tabela public.eventos no Supabase)
-- Rode no painel do Supabase: SQL Editor → New query → cole → Run.

-- 1) Uma vez: data e hora de cada evento (eventos antigos ficam sem data; os novos também levam dados->>'em')
alter table public.eventos add column if not exists created_at timestamptz not null default now();

-- 2) Salas jogadas, com quem jogou e por onde entrou (criou / lista de salas abertas / código / link)
select coalesce(created_at, (dados->>'em')::timestamptz) at time zone 'America/Sao_Paulo' as quando,
       tipo, sala, dados->>'base' as modo, dados->>'anfitriao' as anfitriao,
       (select string_agg(q->>'tecnico' || ' (' || (q->>'via') || ')', ', ') from jsonb_array_elements(dados->'quem') q) as tecnicos,
       dados->>'campeao' as campeao
from public.eventos
order by quando desc nulls last
limit 200;

-- 3) Quem entrou sem ser pelo link de vocês: técnicos que vieram pela lista de salas abertas ou digitando o código
select coalesce(created_at, (dados->>'em')::timestamptz) at time zone 'America/Sao_Paulo' as quando, sala,
       q->>'tecnico' as tecnico, q->>'time' as time, q->>'via' as entrou_por
from public.eventos, jsonb_array_elements(dados->'quem') q
where tipo = 'leilao_iniciado' and q->>'via' in ('lista', 'codigo')
order by quando desc nulls last;

-- 4) Resumo por dia
select date(coalesce(created_at, (dados->>'em')::timestamptz) at time zone 'America/Sao_Paulo') as dia,
       count(*) filter (where tipo = 'sala_criada') as salas_criadas,
       count(*) filter (where tipo = 'leilao_iniciado') as leiloes,
       count(*) filter (where tipo = 'campeonato_finalizado') as campeonatos,
       sum((dados->>'humanos')::int) filter (where tipo = 'leilao_iniciado') as tecnicos_humanos
from public.eventos
group by 1 order by 1 desc nulls last;

-- 5) Erros que aconteceram no navegador dos jogadores (os mais recentes primeiro)
select coalesce(created_at, (dados->>'em')::timestamptz) at time zone 'America/Sao_Paulo' as quando,
       sala, dados->>'tela' as tela, dados->>'msg' as erro,
       dados->>'arquivo' || ':' || coalesce(dados->>'linha', '?') as onde,
       dados->>'navegador' as navegador, dados->>'app' as pelo_app
from public.eventos
where tipo = 'erro'
order by quando desc nulls last
limit 100;

-- 6) Erros agrupados: quais mais se repetem (corrigir primeiro os do topo)
select dados->>'msg' as erro, dados->>'arquivo' || ':' || coalesce(dados->>'linha', '?') as onde,
       count(*) as vezes, count(distinct sala) as salas,
       max(coalesce(created_at, (dados->>'em')::timestamptz)) at time zone 'America/Sao_Paulo' as ultima_vez
from public.eventos
where tipo = 'erro'
group by 1, 2 order by vezes desc;

-- 7) Quantos instalaram o jogo como app
select count(*) as instalacoes from public.eventos where tipo = 'app_instalado';

-- 8) FUNIL: de cada 100 visitas, quantas entram numa sala, começam o leilão e terminam o campeonato (por idioma, últimos 28 dias)
--    Só conta quem abriu o site depois da atualização de dez/2026. Uma aba aberta = uma visita.
with v as (
  select dados->>'visita' as visita, min(dados->>'idioma') as idioma,
         bool_or(tipo = 'visita') as chegou,
         bool_or(tipo = 'etapa') as sala,
         bool_or(tipo = 'etapa' and dados->>'etapa' not in ('lobby')) as leilao,
         bool_or(tipo = 'etapa' and dados->>'etapa' in ('cup', 'end')) as campeonato,
         bool_or(tipo = 'etapa' and dados->>'etapa' = 'end') as fim
  from public.eventos
  where dados ? 'visita' and (dados->>'em')::timestamptz > now() - interval '28 days'
  group by 1
)
select idioma, count(*) as visitas,
       count(*) filter (where sala) as entraram_em_sala,
       count(*) filter (where leilao) as jogaram_leilao,
       count(*) filter (where campeonato) as chegaram_ao_campeonato,
       count(*) filter (where fim) as terminaram,
       round(100.0 * count(*) filter (where leilao) / count(*), 1) as pct_visita_leilao,
       round(100.0 * count(*) filter (where fim) / nullif(count(*) filter (where leilao), 0), 1) as pct_leilao_fim
from v where chegou group by 1 order by 2 desc;

-- 9) O mesmo funil por modo, separando solo e com amigos (cada técnico em cada sala conta uma vez)
with p as (
  select dados->>'visita' as visita, sala, min(dados->>'idioma') as idioma, min(dados->>'base') as modo,
         bool_or((dados->>'solo')::boolean) as solo,
         bool_or(dados->>'etapa' <> 'lobby') as leilao, bool_or(dados->>'etapa' = 'end') as fim
  from public.eventos
  where tipo = 'etapa' and (dados->>'em')::timestamptz > now() - interval '28 days'
  group by 1, 2
)
select idioma, modo, case when solo then 'solo' else 'com amigos' end as tipo,
       count(*) as entraram, count(*) filter (where leilao) as jogaram_leilao, count(*) filter (where fim) as terminaram,
       round(100.0 * count(*) filter (where fim) / nullif(count(*) filter (where leilao), 0), 1) as pct_leilao_fim
from p group by 1, 2, 3 order by 4 desc;

-- 10) ONDE PARAM: a última etapa de cada visita. "inicio" = não entrou em sala; lobby = sala de espera; auction = leilão;
--     trades = sobras e trocas; lineup = tática; cup = campeonato; end = foi até o fim.
--     elenco_pct: quanto do elenco a pessoa já tinha quando parou no meio do leilão (0, 25, 50 ou 75)
with ult as (
  select distinct on (dados->>'visita') dados->>'visita' as visita, tipo, dados
  from public.eventos
  where tipo in ('visita', 'etapa') and dados ? 'visita' and (dados->>'em')::timestamptz > now() - interval '28 days'
  order by dados->>'visita', (tipo = 'etapa') desc, (dados->>'em')::timestamptz desc
)
select dados->>'idioma' as idioma, coalesce(dados->>'etapa', 'inicio') as parou_em, (dados->>'elenco')::int as elenco_pct,
       (dados->>'solo')::boolean as solo, count(*) as visitas
from ult group by 1, 2, 3, 4 order by 5 desc;

-- 11) De onde vêm as visitas e em que idioma está o navegador (já mostra se tem gente de fora chegando)
select dados->>'navegador_idioma' as navegador, dados->>'entrada' as entrada, coalesce(dados->>'origem', '(direto)') as origem, count(*) as visitas
from public.eventos
where tipo = 'visita' and (dados->>'em')::timestamptz > now() - interval '28 days'
group by 1, 2, 3 order by 4 desc limit 50;
