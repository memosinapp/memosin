// Catálogo fechado de serviços: modelos prontos (periodicidade sugerida +
// referência de norma) e extras sem periodicidade sugerida (o síndico define).
// Seleção fechada de propósito: texto livre impediria filtrar o mesmo
// serviço como uma coisa só.
export interface ServiceDef {
  name: string; category: string; periodicity: number | null
  norm: string; practiceOnly: boolean; model: boolean
}
export const SERVICES: ServiceDef[] = [
  { name: 'Preventivo do SPDA', category: 'SPDA', periodicity: 36, norm: 'ABNT NBR 5419:2026 — inspeção completa a cada 3 anos para condomínio comum; 1 ano em corrosão severa, área classificada ou serviço essencial. Bombeiros/seguradora podem pedir laudo anual', practiceOnly: false, model: true },
  { name: 'Limpeza da caixa d’água', category: 'Hidráulica', periodicity: 6, norm: 'ABNT NBR 5626:2020 — limpeza semestral', practiceOnly: false, model: true },
  { name: 'Limpeza da caixa de gordura', category: 'Esgoto', periodicity: 3, norm: 'Prática de mercado trimestral (a NBR 8160 exige a caixa, sem fixar prazo de limpeza)', practiceOnly: true, model: true },
  { name: 'Checagem do cabo de aço do portão basculante', category: 'Acessos/Portões', periodicity: 1, norm: 'Prática: inspeção visual mensal (NR-12, NBR ISO 4309 e fabricante; sem prazo fixo em norma)', practiceOnly: true, model: true },
  { name: 'Manutenção do elevador', category: 'Elevador', periodicity: 1, norm: 'ABNT NBR 16083:2012 — preventiva mensal e RIA anual, com empresa conservadora e ART', practiceOnly: false, model: true },
  { name: 'Recarga e inspeção de extintores', category: 'Incêndio', periodicity: 12, norm: 'ABNT NBR 12962:2016 + Portaria Inmetro 58/2022 — recarga anual; inspeção a cada 6 meses para CO₂', practiceOnly: false, model: true },
  { name: 'Dedetização das áreas comuns', category: 'Dedetização', periodicity: 6, norm: 'RDC Anvisa 622/2022 — só empresa licenciada com responsável técnico; na prática, trimestral ou semestral', practiceOnly: false, model: true },
  { name: 'Limpeza de caixa de esgoto/fossa', category: 'Esgoto', periodicity: 12, norm: 'ABNT NBR 7229/13969 — por condição; condomínio de 3 a 12 meses, onde não há rede pública', practiceOnly: false, model: true },
  { name: 'Inspeção do gerador', category: 'Gerador', periodicity: 1, norm: 'Prática: teste mensal sob carga (NBR ISO 8528, NR-12; seguir o fabricante)', practiceOnly: true, model: true },
  { name: 'Revisão de bombas e pressurização', category: 'Hidráulica', periodicity: 6, norm: 'ABNT NBR 5626:2020 — verificação semestral', practiceOnly: false, model: true },
  { name: 'PMOC — revisão mensal do ar-condicionado (áreas comuns)', category: 'Ar-condicionado / PMOC', periodicity: 1, norm: 'Lei 13.589/2018 + Portaria MS 3.523/1998; rotinas pela ABNT NBR 13971 — filtros, bandeja e dreno mensais', practiceOnly: false, model: true },
  { name: 'PMOC — higienização completa do ar-condicionado', category: 'Ar-condicionado / PMOC', periodicity: 6, norm: 'Portaria MS 3.523/1998, Anexo I + ABNT NBR 13971 — higienização completa semestral (prática consagrada)', practiceOnly: false, model: true },
  { name: 'Análise da qualidade do ar interior', category: 'Ar-condicionado / PMOC', periodicity: 6, norm: 'ABNT NBR 17037:2023 — análise semestral por laboratório acreditado ISO/IEC 17025', practiceOnly: false, model: true },
  { name: 'Inspeção do quadro elétrico geral', category: 'Elétrica', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Iluminação das áreas comuns', category: 'Elétrica', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Limpeza de calhas e drenagem pluvial', category: 'Drenagem pluvial', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Inspeção e manutenção da cobertura', category: 'Cobertura', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Manutenção de portões e controle de acesso', category: 'Acessos/Portões', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Manutenção do CFTV', category: 'CFTV', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Manutenção da cerca elétrica', category: 'Cerca elétrica', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Inspeção de hidrantes e do sistema de incêndio', category: 'Incêndio', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Inspeção da rede de gás', category: 'Gás', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Organização de cabeamento e telecom', category: 'Telecom', periodicity: null, norm: '', practiceOnly: false, model: false },
  { name: 'Limpeza e organização da área de lixo', category: 'Lixo', periodicity: null, norm: '', practiceOnly: false, model: false },
]
export const MODELS = SERVICES.filter(s => s.model)
export const serviceByName = (n: string) => SERVICES.find(s => s.name === n)
export const categoriesOf = () => Array.from(new Set(SERVICES.map(s => s.category)))

// Vistoria EssencialPro — sistemas por bloco. "service" liga o sistema ao
// serviço do catálogo com prazo conhecido: ao informar a data da última
// execução na vistoria, o MemoSin cria/atualiza a tarefa daquele serviço.
export interface InspSystem {
  system: string; questions: string[]
  service?: string            // serviço do catálogo com periodicidade/norma
  naQuestions?: string[]      // perguntas com opção "Não se aplica"
}
export const INSP_BLOCKS: { block: string; systems: InspSystem[] }[] = [
  { block: 'Bloco 1 — Estrutura geral', systems: [] },
  { block: 'Bloco 2 — Sistemas técnicos', systems: [
    { system: 'Elétrica', questions: ['Quadro elétrico em bom estado?', 'Disjuntores e fiação sem sinais de aquecimento?'] },
    { system: 'Hidráulica/Abastecimento', service: 'Limpeza da caixa d’água', questions: ['Sem vazamentos visíveis?', 'Pressão da água adequada?', 'Caixa d’água limpa e tampada?'] },
    { system: 'Bombas e pressurização', service: 'Revisão de bombas e pressurização', questions: ['Bombas funcionando sem ruído anormal?', 'Pressurização operando?'] },
    { system: 'Drenagem pluvial', questions: ['Ralos e grelhas desobstruídos?', 'Sem pontos de alagamento?'], naQuestions: ['Calhas limpas?'] },
    { system: 'Esgoto', service: 'Limpeza de caixa de esgoto/fossa', questions: ['Sem retorno ou mau cheiro?', 'Caixas de esgoto acessíveis e limpas?'] },
    { system: 'Cobertura', questions: ['Telhado sem telhas quebradas ou deslocadas?', 'Sem infiltrações no último pavimento?'] },
    { system: 'SPDA/Para-raios', service: 'Preventivo do SPDA', questions: ['Captores e descidas íntegros?', 'Laudo do SPDA dentro da validade?'] },
    { system: 'Acessos/Portões', questions: ['Portões funcionando sem ruído excessivo?', 'Controle de acesso operando?'] },
    { system: 'Portão basculante', service: 'Checagem do cabo de aço do portão basculante', questions: ['Molas e travas em bom estado?'], naQuestions: ['Cabo de aço em bom estado?'] },
    { system: 'CFTV', questions: ['Câmeras com imagem nítida?', 'Gravação funcionando?'] },
    { system: 'Cerca elétrica', questions: ['Cerca energizada e sem danos?', 'Central de choque operando?'] },
    { system: 'Sistema de incêndio', service: 'Recarga e inspeção de extintores', questions: ['Extintores dentro da validade?', 'Hidrantes e sinalização em ordem?'] },
    { system: 'Gás', questions: ['Sem cheiro de gás nas áreas comuns?', 'Abrigo e tubulação em bom estado?'] },
    { system: 'Iluminação das áreas comuns', questions: ['Iluminação interna funcionando?', 'Iluminação externa funcionando?', 'Sem lâmpadas queimadas em pontos críticos?', 'Sensores e fotocélulas operando?', 'Iluminação de emergência funcionando?'] },
    { system: 'Ar-condicionado / PMOC', service: 'PMOC — revisão mensal do ar-condicionado (áreas comuns)', questions: ['Equipamentos das áreas comuns funcionando?', 'Filtros limpos?', 'PMOC e registros em dia?'] },
    { system: 'Telecom/Internet/Cabeamento', questions: ['Cabeamento organizado?', 'Sinal de internet estável nas áreas comuns?'] },
  ]},
  { block: 'Bloco 3 — Histórico de falhas', systems: [] },
  { block: 'Bloco 4 — Operação', systems: [] },
  { block: 'Bloco 5 — Sanitário e ambiental', systems: [
    { system: 'Lixo', questions: ['Área de lixo limpa e organizada?', 'Coleta ocorrendo conforme o combinado?'] },
    { system: 'Caixa de gordura', service: 'Limpeza da caixa de gordura', questions: ['Caixa de gordura sem transbordo?', 'Limpeza em dia?'] },
    { system: 'Dedetização', service: 'Dedetização das áreas comuns', questions: ['Sem sinais de pragas nas áreas comuns?', 'Dedetização em dia?'] },
  ]},
]
export const ALL_INSP_SYSTEMS = INSP_BLOCKS.flatMap(b => b.systems.map(s => ({ ...s, block: b.block })))
export const HISTORY_QUESTIONS = ['Quais os problemas mais recorrentes?', 'Qual foi o último problema grave?', 'Existe algo que sempre volta?', 'Já houve gasto sem solução?']
export const OPERATION_QUESTIONS = ['Existe zelador?', 'Nível técnico do zelador', 'As demandas estão organizadas?', 'Existe controle de manutenção?']
export const EMERGENCY_TOPICS = ['Bomba de recalque', 'SPDA / Para-raios', 'Caixa d’água', 'Caixa de gordura', 'Portão basculante', 'Portões / Acessos', 'Elétrica', 'Hidráulica / Abastecimento', 'Esgoto', 'Drenagem pluvial', 'Cobertura', 'Elevador', 'Ar-condicionado', 'CFTV', 'Cerca elétrica', 'Sistema de incêndio', 'Gás', 'Iluminação das áreas comuns', 'Telecom / Internet', 'Dedetização', 'Lixo', 'Outro']
