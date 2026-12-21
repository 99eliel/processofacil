export type ModuleKey =
  | 'materiais'
  | 'produtos'
  | 'fichas'
  | 'workflow'
  | 'ordens'
  | 'qualidade'

export type CompanyBranch = {
  id: string
  nome: string
  ativo?: boolean
}

export type Company = {
  id: string
  nome: string
  nomeFantasia: string
  documento: string
  logoUrl?: string
  ownerUid?: string
  modulos: Record<ModuleKey, boolean>
  filiais: CompanyBranch[]
  ativo?: boolean
}

export type CompanyMembership = {
  empresaId: string
  nomeFantasia: string
  perfis: string[]
  ativo: boolean
}

export type Supplier = {
  id: string
  nome: string
  contato?: string
  telefone?: string
  email?: string
  observacao?: string
  ativo: boolean
}

export type Category = {
  id: string
  nome: string
  parentId: string | null
  nivel: number
  prefixo?: string
  ativo: boolean
}

export type UnitDefinition = {
  id: string
  simbolo: string
  nome: string
  ativo: boolean
}

export type MaterialSupplier = {
  fornecedorId: string
  nomeSnapshot: string
  principal: boolean
  referenciaFornecedor?: string
}

export type Material = {
  id: string
  codigo: string
  codigoLegado?: string
  descricao: string
  buscaNormalizada?: string
  categoriaId?: string
  categoria: string
  unidade: string
  fornecedores: MaterialSupplier[] | string[]
  custoUnitario?: number | null
  leadTimeDias?: number | null
  loteMinimo?: number | null
  observacao?: string
  ativo: boolean
}

export type CodeSegment = {
  id: string
  nome: string
  tamanho: number
  obrigatorio: boolean
  ordem: number
}

export type Product = {
  id: string
  codigo: string
  descricao: string
  classificacoes: Record<string, string>
  revisaoVigente?: number
  modelo3d?: { path: string; nome: string; tamanho: number } | null
  status: 'ativo' | 'inativo'
  excluido?: boolean
  excluidoEm?: unknown
  excluidoPor?: string
}

export type TechnicalSheet = {
  id: string
  produtoCodigo: string
  produtoDescricao: string
  revisao: number
  status: string
  blocos: string[]
  atualizadoEm: string
}

export type WorkflowStage = {
  id: string
  nome: string
  perfil: string
  ordem: number
  obrigatoria: boolean
}

export type ProductionOrder = {
  id: string
  numero: string
  itens: number
  variantes: number
  status: string
  prazo: string
  progresso: number
}

export type CompanySettings = {
  unidades: UnitDefinition[]
  estrategiaCodigo: {
    tipo: 'manual' | 'sequencial' | 'segmentado' | 'externo'
    prefixo?: string
    digitos?: number
    segmentos?: CodeSegment[]
  }
  modulos: Record<ModuleKey, boolean>
}


export type BomLine = {
  id: string
  materialId: string
  codigoSnapshot: string
  descricaoSnapshot: string
  fornecedorId?: string
  fornecedorSnapshot?: string
  referenciaFornecedorSnapshot?: string
  corRegra: 'produto' | 'fixa' | 'nao_aplica'
  corFixa?: string
  consumo: number
  consumoPorTamanho?: Record<string, number>
  unidade: string
  perdaPercentual: number
  observacao?: string
}

export type MeasurementValue = {
  tamanho: string
  valor: number | null
}

export type MeasurementRow = {
  id: string
  ponto: string
  tolerancia: number
  valores: MeasurementValue[]
}

export type ProductMeasurementTemplate = {
  id: string
  nome: string
  tamanhos: string[]
  pontos: Array<{
    ponto: string
    tolerancia: number
  }>
  ativo: boolean
  criadoEm?: unknown
  alteradoEm?: unknown
}

export type TechnicalChecklistItem = {
  id: string
  descricao: string
  obrigatorio: boolean
}

export type TechnicalMedia = {
  id: string
  tipo: 'imagem' | 'video'
  url: string
  path?: string
  legenda: string
  ordem: number
}

export type TechnicalOperation = {
  chronometryPopId?: string | null
  chronometryStudyId?: string | null
  pop?: import('./popModel').PopReference | null
  id: string
  ordem: number
  codigo: string
  nome: string
  descricao: string
  maquina: string
  maquinaId?: string
  maquinaCodigo?: string
  equipeId?: string
  equipeNome?: string
  regulagem: string
  ferramenta: string
  aparelhoCodigo?: string
  tempoPadraoMin: number | null
  dificuldade: '' | 'facil' | 'medio' | 'dificil'
  pontosCriticos: string[]
  instrucoes: string[]
  midias: TechnicalMedia[]
}

export type TechnicalFabricData = {
  tecidoPrincipal: string
  composicao: string
  gramatura: string
  largura: string
  rendimento: string
  fornecedor: string
  cor: string
  encolhimentoMaximo: string
  solidezCor: string
}

export type TechnicalCuttingProcess = {
  encaixe: string
  consumoTecido: string
  comprimentoRisco: string
  alturaEnfesto: string
  numeroFolhas: string
  perdasPercentual: string
}

export type TechnicalNeedleThread = {
  id: string
  maquina: string
  agulha: string
  linha: string
  /** Campo adicional das revisões novas; documentos antigos podem não possuí-lo. */
  fio?: string
}

export type TechnicalQualityControl = {
  pontosCriticos: string[]
  defeitosNaoAceitos: string[]
}

export type TechnicalAttachment = {
  id: string
  tipo: 'molde' | 'encaixe' | 'desenho' | 'pop' | 'video' | 'relatorio_medidas' | 'aprovacao_cliente' | 'qualidade' | 'outro'
  nome: string
  url?: string
  path?: string
}

export type TechnicalProductImageType =
  | 'frente'
  | 'costas'
  | 'detalhe_1'
  | 'detalhe_2'
  | 'peca_perfeita'
  | 'outro'

export type PhotoAnnotation = { id:string; x:number; y:number; text:string }
export type DevelopmentEntry = { id:string; data:string; etapa:string; responsavel:string; registro:string }
export type TechnicalProductImage = {
  anotacoes?: PhotoAnnotation[]
  url: string
  path?: string
  legenda: string
  ordem: number
  tipo?: TechnicalProductImageType
}

export type TechnicalProductDna = {
  tempoPadraoMin: number | null
  maquinaPrincipal: string
  nivelDificuldade: '' | 'facil' | 'medio' | 'dificil'
  principaisErros?: string[]
}

export type TechnicalRevision = {
  /** Controle local para detectar alterações externas nas operações. */
  operacoesBase?: { valor: string }
  modelagemCodigo?: string
  modelista?: string
  dataCriacaoDocumento?: string
  dataPilotagem?: string
  statusOrigem?: string
  tamanhoBase?: string
  historicoDesenvolvimento?: DevelopmentEntry[]
  corteIndustrial?: TechnicalCuttingProcess
  criadoEm?: unknown
  id: string
  numero: number
  status: 'rascunho' | 'em_validacao' | 'padrao' | 'obsoleta'
  produtoCodigo: string
  produtoDescricao: string
  motivoRevisao?: string
  construcao: string
  cliente: string
  colecao: string
  familia: string
  modelo: string
  responsavelTecnico: string
  dadosTecido: TechnicalFabricData
  processoCorte: TechnicalCuttingProcess
  agulhasLinhas: TechnicalNeedleThread[]
  controleQualidade: TechnicalQualityControl
  anexos: TechnicalAttachment[]
  dnaProduto: TechnicalProductDna
  blocos: {
    bom: boolean
    medidas: boolean
    checklist: boolean
  }
  bom: BomLine[]
  tamanhos: string[]
  medidas: MeasurementRow[]
  checklist: TechnicalChecklistItem[]
  operacoes: TechnicalOperation[]
  imagens: TechnicalProductImage[]
  aprovadoPor?: string
  aprovadoEm?: unknown
}

export type TechnicalSheetSummary = {
  id: string
  produtoCodigo: string
  produtoDescricao: string
  revisaoVigente?: number | null
  revisaoRascunho?: number | null
  status: 'sem_ficha' | 'rascunho' | 'em_validacao' | 'padrao'
  alteradoEm?: unknown
}


export type ProductionVariant = {
  id: string
  nome: string
  quantidade: number
}

export type ProductionOrderItemRecord = {
  id: string
  produtoCodigo: string
  produtoDescricao: string
  revisao: number | null
  cor?: string
  variantes: ProductionVariant[]
  quantidadeTotal: number
}

export type FrozenKitLine = {
  id: string
  materialId: string
  codigoSnapshot: string
  descricaoSnapshot: string
  fornecedorSnapshot?: string
  unidade: string
  quantidadeNecessaria: number
  corRegra: string
  corFixa?: string
}

export type OrderHistoryEntry = {
  id: string
  acao: string
  etapaId?: string | null
  uid: string
  em: unknown
  observacao?: string
}

export type ProductionOperationTask = {
  id: string
  itemId: string
  produtoCodigo: string
  produtoDescricao: string
  revisao: number
  cor?: string
  operacao: TechnicalOperation
  status: 'pendente' | 'em_execucao' | 'concluida' | 'bloqueada'
  iniciadoEm?: unknown
  concluidoEm?: unknown
  operadorUid?: string
  equipeId?: string
  equipeNome?: string
  observacao?: string
}

export type ProductionOrderRecord = {
  id: string
  numero: string
  prazo?: string
  observacao?: string
  excluido?: boolean
  excluidoEm?: unknown
  excluidoPor?: string
  status: 'rascunho' | 'liberada' | 'em_fluxo' | 'concluida' | 'cancelada' | 'reprovada'
  modoProducao?: 'quantidade'
  workflowStageId?: string | null
  reprovadaNaEtapaId?: string | null
  itens: ProductionOrderItemRecord[]
  kit: FrozenKitLine[]
  operacoes: ProductionOperationTask[]
  historico: OrderHistoryEntry[]
  alteradoEm?: unknown
}


export type QualityCriterion = {
  id: string
  nome: string
  tipo: 'numerico' | 'checklist'
  nominal?: number
  tolerancia?: number
  severidade: 'critico' | 'maior' | 'menor'
}

export type QualityResult = {
  criterioId: string
  criterioNome: string
  tipo: 'numerico' | 'checklist'
  valor?: number
  conforme: boolean
  nominal?: number
  tolerancia?: number
  severidade: 'critico' | 'maior' | 'menor'
}

export type QualitySample = {
  numero: number
  resultados: QualityResult[]
  aprovada: boolean
}

export type QualityInspection = {
  id: string
  opId: string
  opNumero: string
  criterios: QualityCriterion[]
  amostras: QualitySample[]
  resultadoGeral: 'aprovada' | 'reprovada'
  observacao?: string
  inspetorUid: string
  criadoEm?: unknown
}
