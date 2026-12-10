import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  ClipboardCheck,
  FileText,
  History,
  ImagePlus,
  Info,
  ListChecks,
  Loader2,
  PackagePlus,
  Plus,
  Printer,
  Ruler,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react'
import { useSystem } from '../system/SystemProvider'
import { createMeasurementTemplate } from '../firebase/measurementTemplateRepository'
import {operationTimeSummary} from '../domain/technicalEnhancements'
import {registrationName,duplicateName} from '../domain/registrationText'
import { createProduct, generateNextProductCode } from '../firebase/productRepository'
import type { CodeStrategy } from '../domain/codeEngine'
import { useTenantCollection } from '../hooks/useTenantCollection'
import {
  compareTechnicalRevisions,
  copyTechnicalContent,
  createBomLine,
  getTechnicalRevision,
  listTechnicalRevisions,
  openOrCreateTechnicalDraft,
  publishTechnicalRevision,
  returnTechnicalRevisionToDraft,
  saveTechnicalDraft,
  submitTechnicalRevision,
} from '../firebase/technicalSheetRepository'
import {
  deleteTechnicalSheetImage,
  uploadTechnicalAttachment,
  uploadTechnicalSheetImage,
} from '../firebase/storageRepository'
import TechnicalOperationsEditor from '../components/TechnicalOperationsEditor'
import BomMaterialPicker from '../components/BomMaterialPicker'
import QuickMaterialModal from '../components/QuickMaterialModal'
import TechnicalSheetPrintDocument from '../components/TechnicalSheetPrintDocument'
import AnnotatedPhoto from '../components/AnnotatedPhoto'
import TechnicalExtrasEditor, {ModelFields} from '../components/TechnicalExtrasEditor'
import {parseTechnicalImport,importTechnicalDraft} from '../firebase/technicalImportRepository'
import '../technical-industrial.css'
import type { BomLine, Material, MaterialSupplier, Product, ProductMeasurementTemplate, TechnicalRevision, TechnicalSheetSummary } from '../domain/types'


const attachmentDefinitions: Array<{
  tipo: TechnicalRevision['anexos'][number]['tipo']
  nome: string
}> = [
  { tipo: 'molde', nome: 'Molde PDF' },
  { tipo: 'encaixe', nome: 'Encaixe Audaces' },
  { tipo: 'desenho', nome: 'Desenho Técnico' },
  { tipo: 'pop', nome: 'Procedimento Operacional (POP)' },
  { tipo: 'video', nome: 'Vídeo Operacional' },
  { tipo: 'relatorio_medidas', nome: 'Relatório de Medidas' },
  { tipo: 'aprovacao_cliente', nome: 'Aprovação do Cliente' },
]

function imageTypeLabel(tipo: TechnicalRevision['imagens'][number]['tipo']) {
  if (tipo === 'frente') return 'Foto da frente'
  if (tipo === 'costas') return 'Foto das costas'
  if (tipo === 'detalhe_1') return 'Detalhe 1'
  if (tipo === 'detalhe_2') return 'Detalhe 2'
  if (tipo === 'peca_perfeita') return 'Peça perfeita'
  return 'Outra referência'
}

export default function TechnicalSheetsPage({
  notify,
  initialProductCode = '',
  initialRevisionNumber = 0,
  initialCompany = '',
  onFocusConsumed,
}: {
  notify: (message: string) => void
  initialProductCode?: string
  initialRevisionNumber?: number
  initialCompany?: string
  onFocusConsumed?: () => void
}) {
  const auth = useSystem()
  const empresaId = auth.activeCompany?.id
  const user = auth.user
  const { items: products, loading: productsLoading } = useTenantCollection<Product>(empresaId, 'produtos', 'descricao')
  const { items: materials } = useTenantCollection<Material>(empresaId, 'materiais', 'descricao')
  const { items: summaries, loading, error } = useTenantCollection<TechnicalSheetSummary>(empresaId, 'fichas', 'produtoDescricao')
  const { items: measurementTemplates } = useTenantCollection<ProductMeasurementTemplate>(empresaId, 'modelosMedidas', 'nome')
  const [selectedProductCode, setSelectedProductCode] = useState('')
  const [editor, setEditor] = useState<TechnicalRevision | null>(null)
  const operationTimes=operationTimeSummary(editor?.operacoes??[])
  const [history, setHistory] = useState<TechnicalRevision[]>([])
  const [busy, setBusy] = useState(false)
  const [materialToAdd, setMaterialToAdd] = useState('')
  const [quickMaterialOpen, setQuickMaterialOpen] = useState(false)
  const [newSize, setNewSize] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)
  const [imageUploadError, setImageUploadError] = useState('')
  const [imageUploadName, setImageUploadName] = useState('')
  const [imageTypeToUpload, setImageTypeToUpload] = useState<'frente' | 'costas' | 'detalhe_1' | 'detalhe_2' | 'peca_perfeita' | 'outro'>('frente')
  const [localError, setLocalError] = useState('')
  const [printPreview, setPrintPreview] = useState(false)
  const [copySourceCode, setCopySourceCode] = useState('')
  const [copySourceHistory, setCopySourceHistory] = useState<TechnicalRevision[]>([])
  const [copySourceRevision, setCopySourceRevision] = useState<number | ''>('')
  const [copyMode, setCopyMode] = useState<'completa' | 'medidas' | 'materiais' | 'operacoes'>('completa')
  const [compareLeft, setCompareLeft] = useState<number | ''>('')
  const [compareRight, setCompareRight] = useState<number | ''>('')
  const [compareResults, setCompareResults] = useState<ReturnType<typeof compareTechnicalRevisions>>([])
  const [measurementTemplateId, setMeasurementTemplateId] = useState('')
  const [productModal, setProductModal] = useState(false)
  const [quickProductDescription, setQuickProductDescription] = useState('')
  const [quickManualCode, setQuickManualCode] = useState('')
  const [quickExternalCode, setQuickExternalCode] = useState('')
  const [quickSegmentValues, setQuickSegmentValues] = useState<Record<string, string>>({})
  const [quickProductFamily, setQuickProductFamily] = useState('')
  const [quickProductModel, setQuickProductModel] = useState('')
  const [quickProductColor, setQuickProductColor] = useState('')

  const selectedProduct = products.find((item) => item.codigo === selectedProductCode && !item.excluido)
  const canEditSheet=auth.activeMembership.perfis.some(r=>['admin','engenharia'].includes(r))
  const editable = canEditSheet && editor?.status === 'rascunho'
  const canPublish = (auth.activeMembership?.perfis ?? []).some((role) => ['admin'].includes(role))
  const visibleSummaries = useMemo(() => {
    const visibleCodes = new Set(products.filter((product) => !product.excluido).map((product) => product.codigo))
    return summaries.filter((summary) => visibleCodes.has(summary.produtoCodigo))
  }, [products, summaries])
  const summaryByCode = useMemo(() => new Map(visibleSummaries.map((item) => [item.produtoCodigo, item])), [visibleSummaries])
  const productCodeStrategy = auth.settings.estrategiaCodigo as CodeStrategy

  const refreshHistory = async (codigo: string) => {
    if (!empresaId) return
    setHistory(await listTechnicalRevisions(empresaId, codigo))
  }

  useEffect(() => {
    if (editor) refreshHistory(editor.produtoCodigo).catch(console.error)
  }, [editor?.produtoCodigo, editor?.numero])

  useEffect(() => {
    if (!empresaId || !copySourceCode) {
      setCopySourceHistory([])
      setCopySourceRevision('')
      return
    }
    listTechnicalRevisions(empresaId, copySourceCode)
      .then((items) => {
        setCopySourceHistory(items)
        const preferred = items.find((item) => item.status === 'padrao') ?? items[0]
        setCopySourceRevision(preferred?.numero ?? '')
      })
      .catch((reason) => {
        console.error(reason)
        setCopySourceHistory([])
        setCopySourceRevision('')
      })
  }, [empresaId, copySourceCode])

  useEffect(() => {
    if (history.length < 2) {
      setCompareLeft('')
      setCompareRight('')
      setCompareResults([])
      return
    }
    if (compareLeft === '' || !history.some((item) => item.numero === compareLeft)) {
      setCompareLeft(history[1]?.numero ?? '')
    }
    if (compareRight === '' || !history.some((item) => item.numero === compareRight)) {
      setCompareRight(history[0]?.numero ?? '')
    }
  }, [history.map((item) => item.numero).join(',')])

  const exactFocus = useRef('')
  useEffect(()=>{
    if(!initialProductCode||!initialRevisionNumber||!empresaId)return
    const key=JSON.stringify([empresaId,initialProductCode,initialRevisionNumber,initialCompany]);if(exactFocus.current===key)return;exactFocus.current=key
    if(initialCompany&&initialCompany!==empresaId){setLocalError('Este QR Code pertence a outra empresa. Selecione a empresa correta.');return}
    let live=true;setBusy(true);setLocalError('');getTechnicalRevision(empresaId,initialProductCode,initialRevisionNumber).then(r=>{if(!live)return;if(!r)throw new Error('Revisão indicada pelo QR Code não encontrada.');setSelectedProductCode(initialProductCode);setEditor(r)}).catch(e=>{if(live)setLocalError(e.message??String(e))}).finally(()=>{if(live)setBusy(false)});return()=>{live=false;exactFocus.current=''}
  },[empresaId,initialProductCode,initialRevisionNumber,initialCompany])
  useEffect(() => {
    if (initialRevisionNumber || !initialProductCode || !empresaId || !user || editor) return
    const product = products.find((item) => item.codigo === initialProductCode && !item.excluido)
    if (!product) return

    onFocusConsumed?.()
    const summary = summaryByCode.get(initialProductCode)
    if (summary) {
      void openSummary(summary)
    } else {
      void openOrCreate(product)
    }
  }, [initialProductCode, empresaId, user?.uid, products.length, summaries.length, editor])

  const resetQuickProduct = () => {
    setQuickProductDescription('')
    setQuickManualCode('')
    setQuickExternalCode('')
    setQuickSegmentValues({})
    setQuickProductFamily('')
    setQuickProductModel('')
    setQuickProductColor('')
  }

  const openQuickProduct = () => {
    if(!canEditSheet)return
    resetQuickProduct()
    setLocalError('')
    setProductModal(true)
  }

  const createProductAndOpenSheet = async () => {
    if (!empresaId || !user || !canEditSheet) return
    const description = registrationName(quickProductDescription)
    if (!description) {
      setLocalError('Informe a descrição do novo produto.')
      return
    }

    const duplicate=duplicateName(products,description)
    if(duplicate){setLocalError('Já existe uma ficha/produto com este nome ('+duplicate.codigo+'). Abra a ficha existente ou escolha outro nome.');return}
    setBusy(true)
    setLocalError('')
    try {
      const codigo = await generateNextProductCode(
        empresaId,
        productCodeStrategy,
        {
          manual: quickManualCode,
          external: quickExternalCode,
          segmentValues: quickSegmentValues,
        },
      )

      const classificacoes = Object.fromEntries(
        [
          ['familia', quickProductFamily.trim()],
          ['modelo', quickProductModel.trim()],
          ['cor', quickProductColor.trim()],
        ].filter(([, value]) => Boolean(value)),
      )

      await createProduct(empresaId, user.uid, {
        codigo,
        descricao: description,
        classificacoes,
      })

      const product: Product = {
        id: codigo,
        codigo,
        descricao: description,
        classificacoes,
        status: 'ativo',
      }

      const revision = await openOrCreateTechnicalDraft(empresaId, user.uid, product)
      setSelectedProductCode(codigo)
      setEditor(revision)
      setProductModal(false)
      resetQuickProduct()
      notify(`Produto ${codigo} criado. A Ficha Técnica REV 01 já está aberta para preenchimento.`)
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível criar o produto.')
    } finally {
      setBusy(false)
    }
  }

  const importFile = async (file:File) => {
    if(!empresaId||!user||busy)return
    if(!auth.activeMembership.perfis.some(role=>['admin','engenharia'].includes(role))){setLocalError('Sem permissão para importar fichas.');return}
    setBusy(true);setLocalError('')
    try{const p=parseTechnicalImport(await file.text());if(!window.confirm('Importar '+p.revision.produtoCodigo+' como nova ficha em rascunho? Nenhum registro existente será substituído.'))return;const r=await importTechnicalDraft(empresaId,user.uid,p);setSelectedProductCode(r.produtoCodigo);setEditor(r);notify('Ficha Técnica importada. Confira os dados antes de aprovar.')}catch(e){setLocalError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
  }
  const openOrCreate = async (product: Product) => {
    if (!empresaId || !user) return
    if(!canEditSheet){const summary=summaries.find(s=>s.produtoCodigo===product.codigo);if(!summary){setLocalError('Não há ficha disponível para consulta.');return}await openSummary(summary);return}
    setBusy(true)
    setLocalError('')
    try {
      const revision = await openOrCreateTechnicalDraft(empresaId, user.uid, product)
      setEditor(revision)
      setSelectedProductCode(product.codigo)
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível abrir a ficha.')
    } finally {
      setBusy(false)
    }
  }

  const openSummary = async (summary: TechnicalSheetSummary) => {
    if (!empresaId) return
    const numero = summary.revisaoRascunho ?? summary.revisaoVigente
    if (!numero) return
    setBusy(true)
    try {
      const revision = await getTechnicalRevision(empresaId, summary.produtoCodigo, numero)
      if (revision) {
        setEditor(revision)
        setSelectedProductCode(summary.produtoCodigo)
      }
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!empresaId || !user || !editor) return
    setBusy(true)
    setLocalError('')
    try {
      await saveTechnicalDraft(empresaId, user.uid, editor)
      notify('Rascunho salvo.')
      await refreshHistory(editor.produtoCodigo)
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível salvar.')
    } finally {
      setBusy(false)
    }
  }

  const submit = async () => {
    if (!empresaId || !user || !editor) return
    if (editor.numero > 1 && !editor.motivoRevisao?.trim()) {
      setLocalError('Informe o motivo da revisão antes de enviar para validação.')
      return
    }
    setBusy(true)
    setLocalError('')
    try {
      await saveTechnicalDraft(empresaId, user.uid, editor)
      await submitTechnicalRevision(empresaId, user.uid, editor)
      setEditor({ ...editor, status: 'em_validacao' })
      notify('Ficha enviada para validação.')
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível enviar.')
    } finally {
      setBusy(false)
    }
  }

  const returnToDraft = async () => {
    if (!empresaId || !user || !editor) return
    setBusy(true)
    try {
      await returnTechnicalRevisionToDraft(empresaId, user.uid, editor)
      setEditor({ ...editor, status: 'rascunho' })
      notify('Revisão devolvida para edição.')
    } finally {
      setBusy(false)
    }
  }

  const publish = async () => {
    if (!empresaId || !user || !editor) return
    setBusy(true)
    setLocalError('')
    try {
      await publishTechnicalRevision(empresaId, user.uid, editor)
      setEditor({ ...editor, status: 'padrao' })
      notify('Revisão publicada como padrão.')
      await refreshHistory(editor.produtoCodigo)
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível publicar.')
    } finally {
      setBusy(false)
    }
  }

  const addMaterial = () => {
    if (!editor || !editable) return
    const material = materials.find((item) => item.id === materialToAdd && item.ativo)
    if (!material) return
    setEditor((current) => current && current.status === 'rascunho'
      ? { ...current, bom: [...current.bom, createBomLine(material)] }
      : current)
    setMaterialToAdd('')
    notify('Material adicionado aos Materiais do Produto. Salve o rascunho da Ficha Técnica para registrar as alterações.')
  }

  const quickMaterialCreated = (material: Material) => {
    setEditor((current) => current && current.status === 'rascunho'
      ? { ...current, bom: [...current.bom, createBomLine(material)] }
      : current)
    setMaterialToAdd('')
    setQuickMaterialOpen(false)
    notify('Material cadastrado e adicionado aos Materiais do Produto. Salve a Ficha Técnica para gravar as alterações.')
  }

  const updateBom = (id: string, patch: Partial<BomLine>) => {
    if (!editor || !editable) return
    setEditor({ ...editor, bom: editor.bom.map((line) => line.id === id ? { ...line, ...patch } : line) })
  }

  const removeBom = (id: string) => {
    if (!editor || !editable) return
    setEditor({ ...editor, bom: editor.bom.filter((line) => line.id !== id) })
  }

  const setBomSupplier = (line: BomLine, fornecedorId: string) => {
    if (!editor || !editable) return
    const material = materials.find((item) => item.id === line.materialId)
    const supplier = material?.fornecedores.find(
      (item) => typeof item !== 'string' && item.fornecedorId === fornecedorId,
    )

    updateBom(line.id, {
      fornecedorId: typeof supplier === 'object' ? supplier.fornecedorId : undefined,
      fornecedorSnapshot: typeof supplier === 'object' ? supplier.nomeSnapshot : undefined,
      referenciaFornecedorSnapshot: typeof supplier === 'object'
        ? supplier.referenciaFornecedor
        : undefined,
    })
  }

  const applyMeasurementTemplate = () => {
    if (!editor || !editable || !measurementTemplateId) return
    const template = measurementTemplates.find((item) => item.id === measurementTemplateId)
    if (!template) return

    if ((editor.tamanhos.length > 0 || editor.medidas.length > 0)
      && !window.confirm('Aplicar este modelo substituirá a grade e os pontos de medida atuais deste rascunho. Continuar?')) {
      return
    }

    setEditor({
      ...editor,
      blocos: { ...editor.blocos, medidas: true },
      tamanhos: [...template.tamanhos],
      medidas: template.pontos.map((point) => ({
        id: crypto.randomUUID(),
        ponto: point.ponto,
        tolerancia: Number(point.tolerancia || 0),
        valores: template.tamanhos.map((size) => ({
          tamanho: size,
          valor: null,
        })),
      })),
    })
    notify(`Modelo "${template.nome}" aplicado. Preencha os valores das medidas.`)
  }

  const saveCurrentMeasurementTemplate = async () => {
    if (!editor || !editable || !empresaId || !user) return
    if (editor.tamanhos.length === 0) {
      setLocalError('Defina uma grade antes de salvar um modelo.')
      return
    }

    const suggested = [editor.familia, editor.modelo].filter(Boolean).join(' · ') || editor.produtoDescricao
    const nome = window.prompt('Nome do modelo de grade e medidas:', suggested)
    if (!nome?.trim()) return

    setBusy(true)
    setLocalError('')
    try {
      await createMeasurementTemplate(empresaId, user.uid, nome, editor)
      notify('Modelo de grade e medidas salvo para reutilização.')
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível salvar o modelo.')
    } finally {
      setBusy(false)
    }
  }

  const addSize = () => {
    if (!editor || !editable) return
    const size = newSize.trim()
    if (!size || editor.tamanhos.includes(size)) return
    setEditor({
      ...editor,
      tamanhos: [...editor.tamanhos, size],
      medidas: editor.medidas.map((row) => ({
        ...row,
        valores: [...row.valores, { tamanho: size, valor: null }],
      })),
    })
    setNewSize('')
  }

  const removeSize = (size: string) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      tamanhos: editor.tamanhos.filter((item) => item !== size),
      medidas: editor.medidas.map((row) => ({
        ...row,
        valores: row.valores.filter((item) => item.tamanho !== size),
      })),
    })
  }

  const addMeasurementRow = () => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      medidas: [
        ...editor.medidas,
        {
          id: crypto.randomUUID(),
          ponto: '',
          tolerancia: 0,
          valores: editor.tamanhos.map((size) => ({
            tamanho: size,
            valor: null,
          })),
        },
      ],
    })
  }

  const updateMeasurementRow = (
    rowId: string,
    patch: Partial<TechnicalRevision['medidas'][number]>,
  ) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      medidas: editor.medidas.map((row) =>
        row.id === rowId ? { ...row, ...patch } : row,
      ),
    })
  }

  const updateMeasurementValue = (
    rowId: string,
    size: string,
    value: number | null,
  ) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      medidas: editor.medidas.map((row) =>
        row.id === rowId
          ? {
              ...row,
              valores: row.valores.map((item) =>
                item.tamanho === size ? { ...item, valor: value } : item,
              ),
            }
          : row,
      ),
    })
  }

  const removeMeasurementRow = (rowId: string) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      medidas: editor.medidas.filter((row) => row.id !== rowId),
    })
  }

  const addChecklistItem = () => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      checklist: [
        ...editor.checklist,
        {
          id: crypto.randomUUID(),
          descricao: '',
          obrigatorio: true,
        },
      ],
    })
  }

  const updateChecklistItem = (
    id: string,
    patch: Partial<TechnicalRevision['checklist'][number]>,
  ) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      checklist: editor.checklist.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    })
  }

  const removeChecklistItem = (id: string) => {
    if (!editor || !editable) return
    setEditor({
      ...editor,
      checklist: editor.checklist.filter((item) => item.id !== id),
    })
  }

  const uploadImage = async (
    file: File,
    tipo: 'frente' | 'costas' | 'detalhe_1' | 'detalhe_2' | 'peca_perfeita' | 'outro',
  ) => {
    if (!editor || !editable || !empresaId || !user) return
    if (editor.imagens.length >= 6) {
      setLocalError('A revisão aceita no máximo 6 imagens.')
      return
    }

    setUploadingImage(true)
    setImageUploadError('')
    setImageUploadName(file.name)
    setLocalError('')
    let uploadedPath = ''

    try {
      const uploaded = await uploadTechnicalSheetImage(
        empresaId,
        editor.produtoCodigo,
        editor.numero,
        file,
      )
      uploadedPath = uploaded.path

      const nextEditor: TechnicalRevision = {
        ...editor,
        imagens: [
          ...editor.imagens,
          {
            url: uploaded.url,
            path: uploaded.path,
            legenda: imageTypeLabel(tipo),
            tipo,
            ordem: editor.imagens.length + 1,
          },
        ],
      }

      await saveTechnicalDraft(empresaId, user.uid, nextEditor)
      setEditor(nextEditor)
      notify('Imagem adicionada e vinculada ao rascunho.')
    } catch (reason) {
      console.error(reason)
      if (uploadedPath) {
        try {
          await deleteTechnicalSheetImage(uploadedPath)
        } catch (cleanupError) {
          console.warn('Não foi possível limpar o upload incompleto.', cleanupError)
        }
      }
      const message = reason instanceof Error ? reason.message : 'Não foi possível enviar a imagem.'
      setImageUploadError(
        message.toLowerCase().includes('permission')
          || message.toLowerCase().includes('unauthorized')
          ? 'O Firebase Storage bloqueou o upload. Publique as regras de Storage do projeto processofacil-3f688.'
          : message,
      )
      setLocalError(message)
    } finally {
      setUploadingImage(false)
      setImageUploadName('')
    }
  }

  const removeImage = async (index: number) => {
    if (!editor || !editable || !empresaId || !user) return
    const image = editor.imagens[index]
    const nextEditor: TechnicalRevision = {
      ...editor,
      imagens: editor.imagens
        .filter((_, itemIndex) => itemIndex !== index)
        .map((item, itemIndex) => ({ ...item, ordem: itemIndex + 1 })),
    }

    try {
      await saveTechnicalDraft(empresaId, user.uid, nextEditor)
      setEditor(nextEditor)

      if (image.path) {
        try {
          await deleteTechnicalSheetImage(image.path)
        } catch (cleanupError) {
          console.warn('Referência removida, mas o arquivo não pôde ser limpo.', cleanupError)
        }
      }

      notify('Imagem removida da revisão.')
    } catch (reason) {
      console.error(reason)
      setLocalError('Não foi possível atualizar a revisão antes de remover a imagem.')
    }
  }

  const copyFromAnotherProduct = async () => {
    if (!empresaId || !user || !editor || !editable || !copySourceCode || copySourceRevision === '') return
    setBusy(true)
    setLocalError('')
    try {
      const source = await getTechnicalRevision(empresaId, copySourceCode, Number(copySourceRevision))
      if (!source) throw new Error('A revisão de origem não foi encontrada.')
      const nextEditor = copyTechnicalContent(editor, source, copyMode)
      await saveTechnicalDraft(empresaId, user.uid, nextEditor)
      setEditor(nextEditor)
      notify(copyMode === 'completa'
        ? 'Ficha Técnica copiada. Revise os dados antes de publicar.'
        : copyMode === 'medidas'
          ? 'Grade e medidas copiadas.'
          : copyMode === 'materiais'
            ? 'Materiais e consumos copiados.'
            : 'Operações copiadas.')
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível copiar os dados técnicos.')
    } finally {
      setBusy(false)
    }
  }

  const compareSelectedRevisions = () => {
    if (compareLeft === '' || compareRight === '') return
    const left = history.find((item) => item.numero === compareLeft)
    const right = history.find((item) => item.numero === compareRight)
    if (!left || !right) return
    setCompareResults(compareTechnicalRevisions(left, right))
  }

  const uploadAttachment = async (
    tipo: TechnicalRevision['anexos'][number]['tipo'],
    nome: string,
    file: File,
  ) => {
    if (!editor || !editable || !empresaId || !user) return
    setBusy(true)
    setLocalError('')
    try {
      const uploaded = await uploadTechnicalAttachment(
        empresaId,
        editor.produtoCodigo,
        editor.numero,
        tipo,
        file,
      )
      const nextEditor: TechnicalRevision = {
        ...editor,
        anexos: [
          ...editor.anexos.filter((item) => item.tipo !== tipo),
          {
            id: crypto.randomUUID(),
            tipo,
            nome,
            url: uploaded.url,
            path: uploaded.path,
          },
        ],
      }
      await saveTechnicalDraft(empresaId, user.uid, nextEditor)
      setEditor(nextEditor)
      notify(`${nome} vinculado à Ficha Técnica.`)
    } catch (reason) {
      console.error(reason)
      setLocalError(reason instanceof Error ? reason.message : 'Não foi possível enviar o anexo.')
    } finally {
      setBusy(false)
    }
  }

  if (editor) {
    const currentProduct = products.find((item) => item.codigo === editor.produtoCodigo)
    return <>
      <button className="back-link" onClick={() => { setEditor(null); setLocalError('') }}><ArrowLeft size={16} /> Voltar para fichas</button>
      <section className="passport-header">
        <div className="passport-thumb"><FileText size={27} /></div>
        <div className="passport-main">
          <span className="section-kicker">{editor.produtoCodigo}</span>
          <h2>{editor.produtoDescricao}</h2>
          <div className="passport-meta">
            <Status status={editor.status} />
            <span>REV {String(editor.numero).padStart(2, '0')}</span>
            <span>{editor.bom.length} materiais cadastrados</span>
            <span>{editor.operacoes.length} operações</span>
          </div>
        </div>
        <div className="passport-actions">
          <button className="secondary-button print-hidden" onClick={() => setPrintPreview(true)}><Printer size={16} /> Ficha para impressão / PDF</button>
          {editable && <button className="secondary-button" onClick={save} disabled={busy}><Save size={16} /> Salvar</button>}
          {editable && <button className="primary-button" onClick={submit} disabled={busy}><Send size={16} /> Enviar validação</button>}
          {canEditSheet && editor.status === 'em_validacao' && <button className="secondary-button" onClick={returnToDraft} disabled={busy}>Devolver</button>}
          {editor.status === 'em_validacao' && canPublish && <button className="primary-button" onClick={publish} disabled={busy}><ShieldCheck size={16} /> Publicar padrão</button>}
          {canEditSheet && editor.status === 'padrao' && currentProduct && <button className="primary-button" onClick={() => openOrCreate(currentProduct)} disabled={busy}><Plus size={16} /> Nova revisão</button>}
        </div>
      </section>

      {localError && <div className="form-error page-message">{localError}</div>}

      <div className="two-columns ft-editor-grid">
        <section className="panel">
          <div className="panel-head"><div><span className="section-kicker">Identificação</span><h3>Construção / processo</h3></div><ClipboardCheck size={20} /></div>
          {editor.numero > 1 && <label className="editor-label"><span>Motivo da revisão *</span><input value={editor.motivoRevisao ?? ''} onChange={(e) => editable && setEditor({ ...editor, motivoRevisao: e.target.value })} disabled={!editable} placeholder="O que mudou nesta revisão?" /></label>}
          <label className="editor-label"><span>Descrição de construção/processo *</span><textarea rows={10} value={editor.construcao} onChange={(e) => editable && setEditor({ ...editor, construcao: e.target.value })} disabled={!editable} placeholder="Descreva como o produto deve ser construído, montado ou executado..." /></label>
          <div className="block-toggles">
            <button className={editor.blocos.bom ? 'active' : ''} disabled={!editable} onClick={() => setEditor({ ...editor, blocos: { ...editor.blocos, bom: !editor.blocos.bom } })}>Materiais do Produto</button>
            <button className={editor.blocos.medidas ? 'active' : ''} disabled={!editable} onClick={() => setEditor({ ...editor, blocos: { ...editor.blocos, medidas: !editor.blocos.medidas } })}>Medidas</button>
            <button className={editor.blocos.checklist ? 'active' : ''} disabled={!editable} onClick={() => setEditor({ ...editor, blocos: { ...editor.blocos, checklist: !editor.blocos.checklist } })}>Checklist</button>
          </div>
        </section>

        <section className="panel ft-history-tools-panel">
          <div className="panel-head"><div><span className="section-kicker">Revisões</span><h3>Histórico e reaproveitamento</h3></div><History size={20} /></div>
          <div className="revision-list">{history.map((item) => <button key={item.id} className={item.numero === editor.numero ? 'active' : ''} onClick={async () => { if (!empresaId) return; const rev = await getTechnicalRevision(empresaId, item.produtoCodigo, item.numero); if (rev) setEditor(rev) }}><span>REV {String(item.numero).padStart(2, '0')}</span><strong>{statusLabel(item.status)}</strong><small>{item.motivoRevisao || (item.numero === 1 ? 'Revisão inicial' : 'Sem motivo informado')}</small></button>)}</div>

          {history.length >= 2 && <div className="ft-revision-tool">
            <div className="ft-revision-tool-title"><ArrowLeftRight size={16} /><div><strong>Comparar revisões</strong><span>Veja o que mudou em materiais, medidas, tecido e operações.</span></div></div>
            <div className="ft-revision-tool-controls">
              <select value={compareLeft} onChange={(e) => setCompareLeft(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Revisão anterior</option>
                {history.map((item) => <option key={item.numero} value={item.numero}>REV {String(item.numero).padStart(2,'0')} · {statusLabel(item.status)}</option>)}
              </select>
              <span>×</span>
              <select value={compareRight} onChange={(e) => setCompareRight(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Revisão atual</option>
                {history.map((item) => <option key={item.numero} value={item.numero}>REV {String(item.numero).padStart(2,'0')} · {statusLabel(item.status)}</option>)}
              </select>
              <button type="button" className="secondary-button compact" onClick={compareSelectedRevisions} disabled={compareLeft === '' || compareRight === '' || compareLeft === compareRight}>Comparar</button>
            </div>
            {compareResults.length > 0 && <div className="revision-diff-list">
              {compareResults.map((diff, index) => <div key={`${diff.categoria}-${diff.campo}-${index}`}>
                <span className="revision-diff-category">{diff.categoria}</span>
                <strong>{diff.campo}</strong>
                <div><span>{diff.anterior}</span><ArrowLeftRight size={13} /><span>{diff.atual}</span></div>
              </div>)}
            </div>}
            {compareResults.length === 0 && compareLeft !== '' && compareRight !== '' && compareLeft !== compareRight && <small className="revision-no-diff">Clique em comparar para analisar as duas revisões.</small>}
          </div>}

          {editable && <div className="ft-revision-tool copy-tool">
            <div className="ft-revision-tool-title"><Copy size={16} /><div><strong>Copiar de outro produto</strong><span>Reaproveite uma peça parecida sem preencher tudo novamente.</span></div></div>
            <div className="ft-copy-grid">
              <label><span>Produto de origem</span><select value={copySourceCode} onChange={(e) => setCopySourceCode(e.target.value)}>
                <option value="">Selecione...</option>
                {products.filter((product) => product.codigo !== editor.produtoCodigo && !product.excluido).map((product) => <option key={product.codigo} value={product.codigo}>{product.codigo} — {product.descricao}</option>)}
              </select></label>
              <label><span>Revisão</span><select value={copySourceRevision} onChange={(e) => setCopySourceRevision(e.target.value ? Number(e.target.value) : '')} disabled={!copySourceCode}>
                <option value="">Selecione...</option>
                {copySourceHistory.map((item) => <option key={item.numero} value={item.numero}>REV {String(item.numero).padStart(2,'0')} · {statusLabel(item.status)}</option>)}
              </select></label>
              <label><span>O que copiar</span><select value={copyMode} onChange={(e) => setCopyMode(e.target.value as typeof copyMode)}>
                <option value="completa">Ficha completa</option>
                <option value="medidas">Somente grade e medidas</option>
                <option value="materiais">Somente materiais e consumos</option>
                <option value="operacoes">Somente operações</option>
              </select></label>
              <button type="button" className="primary-button compact" disabled={busy || !copySourceCode || copySourceRevision === ''} onClick={() => void copyFromAnotherProduct()}><Copy size={15} /> Copiar para este rascunho</button>
            </div>
            <small className="copy-warning">A cópia altera somente o rascunho atual. O código e a identidade do produto de destino são preservados.</small>
          </div>}
        </section>
      </div>

      <section className="panel ft-complete-data-panel">
        <div className="panel-head">
          <div>
            <span className="section-kicker">Dados da impressão</span>
            <h3>Campos completos da Ficha Técnica</h3>
          </div>
          <FileText size={20} />
        </div>

        <div className="ft-complete-subsection">
          <h4>Identificação</h4>
          <div className="form-grid">
            <label><span>Cliente</span><input disabled={!editable} value={editor.cliente} onChange={(e) => setEditor({ ...editor, cliente: e.target.value })} /></label>
            <label><span>Coleção / projeto</span><input disabled={!editable} value={editor.colecao} onChange={(e) => setEditor({ ...editor, colecao: e.target.value })} /></label>
            <label><span>Família / linha</span><input disabled={!editable} value={editor.familia} onChange={(e) => setEditor({ ...editor, familia: e.target.value })} /></label>
            <label><span>Modelo</span><input disabled={!editable} value={editor.modelo} onChange={(e) => setEditor({ ...editor, modelo: e.target.value })} /></label>
            <label className="wide"><span>Responsável técnico</span><input disabled={!editable} value={editor.responsavelTecnico} onChange={(e) => setEditor({ ...editor, responsavelTecnico: e.target.value })} /></label>
            <ModelFields revision={editor} editable={editable} change={p=>setEditor({...editor,...p})}/>
          </div>
        </div>

        <div className="ft-complete-subsection">
          <h4>Dados do tecido</h4>
          <div className="form-grid">
            <label><span>Tecido principal</span><input disabled={!editable} value={editor.dadosTecido.tecidoPrincipal} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, tecidoPrincipal: e.target.value } })} /></label>
            <label><span>Composição</span><input disabled={!editable} value={editor.dadosTecido.composicao} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, composicao: e.target.value } })} /></label>
            <label><span>Gramatura</span><input disabled={!editable} value={editor.dadosTecido.gramatura} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, gramatura: e.target.value } })} /></label>
            <label><span>Largura</span><input disabled={!editable} value={editor.dadosTecido.largura} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, largura: e.target.value } })} /></label>
            <label><span>Rendimento</span><input disabled={!editable} value={editor.dadosTecido.rendimento ?? ''} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, rendimento: e.target.value } })} placeholder="Ex.: 2,70 m/kg" /></label>
            <label><span>Fornecedor</span><input disabled={!editable} value={editor.dadosTecido.fornecedor} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, fornecedor: e.target.value } })} /></label>
            <label><span>Cor</span><input disabled={!editable} value={editor.dadosTecido.cor} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, cor: e.target.value } })} /></label>
            <label><span>Encolhimento máximo</span><input disabled={!editable} value={editor.dadosTecido.encolhimentoMaximo} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, encolhimentoMaximo: e.target.value } })} /></label>
            <label><span>Solidez da cor</span><input disabled={!editable} value={editor.dadosTecido.solidezCor} onChange={(e) => setEditor({ ...editor, dadosTecido: { ...editor.dadosTecido, solidezCor: e.target.value } })} /></label>
          </div>
        </div>

        <div className="ft-complete-subsection">
          <h4>Dados de consumo</h4>
          <div className="form-grid">
            <label><span>Modelo</span><input disabled={!editable} value={editor.processoCorte.encaixe} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, encaixe: e.target.value } })} /></label>
            <label><span>Grade encaixada</span><input disabled={!editable} value={editor.processoCorte.consumoTecido} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, consumoTecido: e.target.value } })} /></label>
            <label><span>Comprimento do risco</span><input disabled={!editable} value={editor.processoCorte.comprimentoRisco} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, comprimentoRisco: e.target.value } })} /></label>
            <label><span>Consumo</span><input disabled={!editable} value={editor.processoCorte.alturaEnfesto} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, alturaEnfesto: e.target.value } })} /></label>
            <label><span>Largura do tecido</span><input disabled={!editable} value={editor.processoCorte.numeroFolhas} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, numeroFolhas: e.target.value } })} /></label>
            <label><span>Aproveitamento</span><input disabled={!editable} value={editor.processoCorte.perdasPercentual} onChange={(e) => setEditor({ ...editor, processoCorte: { ...editor.processoCorte, perdasPercentual: e.target.value } })} /></label>
          </div>
        </div>

        <div className="ft-complete-subsection">
          <div className="ft-complete-subhead">
            <h4>Controle de qualidade</h4>
            {(() => {
              const qualityFile = editor.anexos.find((item) => item.tipo === 'qualidade')
              return <label className={`quality-info-upload ${qualityFile ? 'filled' : ''}`} title="Anexar arquivo com informações de qualidade">
                <Info size={17} />
                <span>{qualityFile ? 'Arquivo de qualidade vinculado' : 'Anexar arquivo de qualidade'}</span>
                {editable && <input type="file" disabled={busy} onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void uploadAttachment('qualidade', 'Dados de qualidade', file)
                  event.currentTarget.value = ''
                }} />}
              </label>
            })()}
          </div>
          <p className="helper-text quality-file-helper">
            Os dados de qualidade desta revisão ficam concentrados no arquivo anexado acima.
          </p>
        </div>

        <div className="ft-complete-subsection">
          <div className="ft-complete-subhead">
            <h4>Agulhas, linhas e fios</h4>
            {editable && <button type="button" className="secondary-button compact" onClick={() => setEditor({ ...editor, agulhasLinhas: [...editor.agulhasLinhas, { id: crypto.randomUUID(), maquina: '', agulha: '', linha: '', fio: '' }] })}><Plus size={15} /> Adicionar registro</button>}
          </div>
          {editor.agulhasLinhas.length === 0 ? <div className="empty-state small-empty"><span>Nenhuma especificação cadastrada.</span></div> :
            <div className="ft-needle-list">{editor.agulhasLinhas.map((item) => <div className={'ft-needle-row' + (editable ? '' : ' is-readonly')} key={item.id}>
              <label className="ft-needle-field"><span>Máquina</span>
                <input disabled={!editable} value={item.maquina} onChange={(e) => setEditor({ ...editor, agulhasLinhas: editor.agulhasLinhas.map((row) => row.id === item.id ? { ...row, maquina: e.target.value } : row) })} placeholder="Ex.: Reta" />
              </label>
              <label className="ft-needle-field"><span>Agulha</span>
                <input disabled={!editable} value={item.agulha} onChange={(e) => setEditor({ ...editor, agulhasLinhas: editor.agulhasLinhas.map((row) => row.id === item.id ? { ...row, agulha: e.target.value } : row) })} placeholder="Ex.: DBx1 nº 11" />
              </label>
              <label className="ft-needle-field"><span>Linha</span>
                <input disabled={!editable} value={item.linha} onChange={(e) => setEditor({ ...editor, agulhasLinhas: editor.agulhasLinhas.map((row) => row.id === item.id ? { ...row, linha: e.target.value } : row) })} placeholder="Ex.: 120 Poliéster" />
              </label>
              <label className="ft-needle-field"><span>Fio</span>
                <input disabled={!editable} value={item.fio ?? ''} onChange={(e) => setEditor({ ...editor, agulhasLinhas: editor.agulhasLinhas.map((row) => row.id === item.id ? { ...row, fio: e.target.value } : row) })} placeholder="Informações do fio" />
              </label>
              {editable && <button type="button" className="icon-button danger-icon ft-needle-remove" aria-label="Remover registro de agulha, linha e fio" title="Remover registro" onClick={() => setEditor({ ...editor, agulhasLinhas: editor.agulhasLinhas.filter((row) => row.id !== item.id) })}><Trash2 size={14} /></button>}
            </div>)}</div>}
        </div>

        <div className="ft-complete-subsection">
          <h4>DNA do produto</h4>
          <div className="form-grid">
            <label><span>Tempo padrão total (min) · automático</span><input aria-label="Tempo padrão total calculado" type="text" readOnly value={operationTimes.partial.toLocaleString('pt-BR',{maximumFractionDigits:10})} title="Soma dos tempos padrão das operações"/><small className="helper-text">{operationTimes.count===0?'Adicione operações para calcular o tempo.':operationTimes.missing>0?'Soma parcial · '+operationTimes.missing+' operação(ões) sem tempo padrão válido.':'Calculado automaticamente pela sequência operacional.'}</small></label>
            <label><span>Nível de dificuldade</span><select disabled={!editable} value={editor.dnaProduto.nivelDificuldade} onChange={(e) => setEditor({ ...editor, dnaProduto: { ...editor.dnaProduto, nivelDificuldade: e.target.value as TechnicalRevision['dnaProduto']['nivelDificuldade'] } })}><option value="">Não informado</option><option value="facil">Fácil</option><option value="medio">Médio</option><option value="dificil">Difícil</option></select></label>
          </div>
        </div>

        <div className="ft-complete-subsection">
          <h4>Anexos da Ficha Técnica</h4>
          <div className="ft-editor-attachment-grid">
            {attachmentDefinitions.map((attachment) => {
              const current = editor.anexos.find((item) => item.tipo === attachment.tipo)
              return <label key={attachment.tipo} className={`ft-editor-attachment ${current ? 'filled' : ''}`}>
                <FileText size={17} />
                <strong>{attachment.nome}</strong>
                <span>{current ? 'Arquivo vinculado' : 'Selecionar arquivo'}</span>
                {editable && <input type="file" disabled={busy} onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void uploadAttachment(attachment.tipo, attachment.nome, file)
                  event.currentTarget.value = ''
                }} />}
              </label>
            })}
          </div>
        </div>
      </section>

      <TechnicalExtrasEditor revision={editor} editable={editable} change={p=>setEditor({...editor,...p})}/>
      <section className="panel ft-images-panel">
        <div className="panel-head">
          <div><span className="section-kicker">Referência visual</span><h3>Imagens da revisão</h3></div>
          <span className="count-badge">{editor.imagens.length}/6</span>
        </div>

        {editable && <div className="ft-image-upload-row print-hidden">
          <select value={imageTypeToUpload} onChange={(e) => setImageTypeToUpload(e.target.value as typeof imageTypeToUpload)}>
            <option value="frente">Foto da frente</option>
            <option value="costas">Foto das costas</option>
            <option value="detalhe_1">Detalhe 1</option>
            <option value="detalhe_2">Detalhe 2</option>
            <option value="peca_perfeita">Peça perfeita</option>
            <option value="outro">Outra referência</option>
          </select>
          <label className="image-upload-button">
            <ImagePlus size={17} />
            <span>{uploadingImage ? 'Enviando imagem...' : 'Selecionar imagem'}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploadingImage || editor.imagens.length >= 6}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void uploadImage(file, imageTypeToUpload)
                event.currentTarget.value = ''
              }}
            />
          </label>
        </div>}

        {uploadingImage && <div className="ft-upload-feedback loading">
          <Loader2 className="spin" size={16} />
          <span>Enviando {imageUploadName || 'imagem'} para o Firebase Storage...</span>
        </div>}
        {imageUploadError && <div className="ft-upload-feedback error">
          <strong>Falha no upload</strong>
          <span>{imageUploadError}</span>
        </div>}

        {editor.imagens.length === 0 ? (
          <div className="empty-state small-empty">
            <ImagePlus size={28} />
            <strong>Sem imagens nesta revisão</strong>
            <span>Adicione fotos, desenhos, referências ou vistas do produto.</span>
          </div>
        ) : (
          <div className="ft-image-grid">
            {editor.imagens.map((image, index) => (
              <figure className="ft-image-card" key={image.path || image.url}>
                <AnnotatedPhoto image={image} onChange={editable?a=>setEditor({...editor,imagens:editor.imagens.map((item,i)=>i===index?{...item,anotacoes:a}:item)}):undefined}/>
                <figcaption>
                  {editable ? (
                    <div className="ft-image-caption-editor">
                      <select
                        value={image.tipo ?? 'outro'}
                        onChange={(event) => setEditor({
                          ...editor,
                          imagens: editor.imagens.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, tipo: event.target.value as TechnicalRevision['imagens'][number]['tipo'], legenda: imageTypeLabel(event.target.value as TechnicalRevision['imagens'][number]['tipo']) }
                              : item,
                          ),
                        })}
                      >
                        <option value="frente">Frente</option>
                        <option value="costas">Costas</option>
                        <option value="detalhe_1">Detalhe 1</option>
                        <option value="detalhe_2">Detalhe 2</option>
                        <option value="peca_perfeita">Peça perfeita</option>
                        <option value="outro">Outra</option>
                      </select>
                      <input
                        value={image.legenda}
                        onChange={(event) => setEditor({
                          ...editor,
                          imagens: editor.imagens.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, legenda: event.target.value }
                              : item,
                          ),
                        })}
                        placeholder="Legenda da imagem"
                      />
                    </div>
                  ) : (
                    <span>{image.legenda || `Imagem ${index + 1}`}</span>
                  )}
                  {editable && (
                    <button
                      className="icon-button danger-icon print-hidden"
                      type="button"
                      onClick={() => removeImage(index)}
                      title="Remover imagem"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <TechnicalOperationsEditor
        editor={editor}
        setEditor={setEditor}
        editable={editable}
        empresaId={empresaId ?? ''}
        notify={notify}
        onError={setLocalError}
      />

      {quickMaterialOpen && editable && <QuickMaterialModal
        onClose={() => setQuickMaterialOpen(false)}
        onCreated={quickMaterialCreated}
      />}

      {editor.blocos.bom && <section className="panel">
        <div className="panel-head"><div><span className="section-kicker">Composição</span><h3>Materiais do Produto</h3></div><span className="count-badge">{editor.bom.length}</span></div>
        {editable && <div className="ft-bom-chooser print-hidden">
          <BomMaterialPicker materials={materials} selectedId={materialToAdd} onChange={setMaterialToAdd} disabled={busy}/>
          <div className="ft-bom-chooser-actions">
            <button className="secondary-button compact" type="button" onClick={addMaterial} disabled={!materialToAdd || busy}>
              <PackagePlus size={16}/> Adicionar material
            </button>
            <button className="primary-button compact" type="button" disabled={busy}
              onClick={() => { setQuickMaterialOpen(true); setLocalError('') }}>
              <Plus size={16}/> Novo material
            </button>
          </div>
        </div>}
        {editor.bom.length === 0 ? <div className="empty-state small-empty"><PackagePlus size={28} /><strong>Nenhum material adicionado</strong><span>Adicione os materiais que compõem este produto.</span></div> :
          <div className="table-wrap"><table className="bom-table"><thead><tr><th>Material</th><th>Fornecedor</th><th>Consumo</th><th>Unidade</th><th>Perda %</th><th>Cor</th><th>Observação</th>{editable && <th></th>}</tr></thead><tbody>{editor.bom.map((line) => <tr key={line.id}><td><strong>{line.codigoSnapshot}</strong><small className="table-sub">{line.descricaoSnapshot}</small></td><td>{editable ? (() => {
          const material = materials.find((item) => item.id === line.materialId)
          const options = material?.fornecedores.filter(
            (item): item is MaterialSupplier => typeof item !== 'string',
          ) ?? []
          return options.length > 0 ? (
            <select
              value={line.fornecedorId ?? ''}
              onChange={(event) => setBomSupplier(line, event.target.value)}
            >
              <option value="">Sem fornecedor</option>
              {options.map((supplier) => (
                <option key={supplier.fornecedorId} value={supplier.fornecedorId}>
                  {supplier.nomeSnapshot}
                  {supplier.referenciaFornecedor ? ` · ${supplier.referenciaFornecedor}` : ''}
                </option>
              ))}
            </select>
          ) : (line.fornecedorSnapshot || '—')
        })() : (line.fornecedorSnapshot || '—')}</td><td>{editable ? <input type="number" min="0.0001" step="0.0001" value={line.consumo} onChange={(e) => updateBom(line.id, { consumo: Number(e.target.value) })} /> : line.consumo}</td><td>{line.unidade}</td><td>{editable ? <input type="number" min="0" step="0.01" value={line.perdaPercentual} onChange={(e) => updateBom(line.id, { perdaPercentual: Number(e.target.value) })} /> : line.perdaPercentual}</td><td>{editable ? <div className="bom-color-editor"><select value={line.corRegra} onChange={(e) => updateBom(line.id, { corRegra: e.target.value as BomLine['corRegra'], corFixa: e.target.value === 'fixa' ? line.corFixa : '' })}><option value="nao_aplica">N/A</option><option value="produto">Segue produto</option><option value="fixa">Fixa</option></select>{line.corRegra === 'fixa' && <input value={line.corFixa ?? ''} onChange={(e) => updateBom(line.id, { corFixa: e.target.value })} placeholder="Cor/acabamento" />}</div> : (line.corRegra === 'fixa' ? line.corFixa || 'Fixa' : line.corRegra === 'produto' ? 'Segue produto' : 'N/A')}</td><td>{editable ? <input value={line.observacao ?? ''} onChange={(e) => updateBom(line.id, { observacao: e.target.value })} /> : line.observacao || '—'}</td>{editable && <td><button className="icon-button danger-icon" onClick={() => removeBom(line.id)}><Trash2 size={15} /></button></td>}</tr>)}</tbody></table></div>}
      </section>}

      {editor.blocos.medidas && <section className="panel ft-measurements-panel">
        <div className="panel-head">
          <div><span className="section-kicker">Especificação dimensional</span><h3>Tabela de medidas</h3></div>
          <span className="count-badge">{editor.medidas.length}</span>
        </div>

        {editable && <div className="measurement-template-toolbar print-hidden">
          <div>
            <span className="section-kicker">Modelos reutilizáveis</span>
            <strong>Grade + pontos de medida</strong>
            <small>Use uma estrutura já padronizada ou salve a grade atual para outras peças.</small>
          </div>
          <select value={measurementTemplateId} onChange={(e) => setMeasurementTemplateId(e.target.value)}>
            <option value="">Selecionar modelo...</option>
            {measurementTemplates.filter((item) => item.ativo !== false).map((item) => <option key={item.id} value={item.id}>
              {item.nome} · {item.tamanhos.join('/')} · {item.pontos.length} ponto(s)
            </option>)}
          </select>
          <button type="button" className="secondary-button compact" disabled={!measurementTemplateId} onClick={applyMeasurementTemplate}>Aplicar modelo</button>
          <button type="button" className="secondary-button compact" disabled={busy || editor.tamanhos.length === 0} onClick={() => void saveCurrentMeasurementTemplate()}>Salvar grade atual</button>
        </div>}

        <div className="size-editor">
          <div className="size-chips">
            {editor.tamanhos.map((size) => (
              <span className="size-chip" key={size}>
                {size}
                {editable && <button type="button" onClick={() => removeSize(size)} title="Remover tamanho">×</button>}
              </span>
            ))}
          </div>
          {editable && <div className="inline-form print-hidden">
            <input
              value={newSize}
              onChange={(event) => setNewSize(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addSize()
                }
              }}
              placeholder="Ex.: P, M, G, 40, 42..."
            />
            <button type="button" className="secondary-button compact" onClick={addSize} disabled={!newSize.trim()}>
              <Plus size={15} /> Tamanho
            </button>
          </div>}
        </div>

        {editor.tamanhos.length === 0 ? (
          <div className="empty-state small-empty">
            <Ruler size={28} />
            <strong>Defina a grade primeiro</strong>
            <span>Adicione tamanhos ou variantes para montar a tabela de medidas.</span>
          </div>
        ) : (
          <>
            {editable && <div className="measurement-toolbar print-hidden">
              <button type="button" className="secondary-button compact" onClick={addMeasurementRow}>
                <Plus size={15} /> Ponto de medida
              </button>
            </div>}

            {editor.medidas.length === 0 ? (
              <div className="empty-state small-empty">
                <Ruler size={28} />
                <strong>Nenhum ponto de medida</strong>
                <span>Adicione qualquer ponto dimensional necessário ao produto.</span>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="measurement-table">
                  <thead>
                    <tr>
                      <th>Ponto de medida</th>
                      <th>Tolerância</th>
                      {editor.tamanhos.map((size) => <th key={size}>{size}</th>)}
                      {editable && <th className="print-hidden"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {editor.medidas.map((row) => (
                      <tr key={row.id}>
                        <td>{editable ? <input value={row.ponto} onChange={(event) => updateMeasurementRow(row.id, { ponto: event.target.value })} placeholder="Ex.: Comprimento total" /> : row.ponto}</td>
                        <td>{editable ? <input type="number" min="0" step="0.01" value={row.tolerancia} onChange={(event) => updateMeasurementRow(row.id, { tolerancia: Number(event.target.value) })} /> : '± ' + row.tolerancia}</td>
                        {editor.tamanhos.map((size) => {
                          const current = row.valores.find((item) => item.tamanho === size)
                          return <td key={size}>{editable ? <input type="number" step="0.01" value={current?.valor ?? ''} onChange={(event) => updateMeasurementValue(row.id, size, event.target.value === '' ? null : Number(event.target.value))} /> : (current?.valor ?? '—')}</td>
                        })}
                        {editable && <td className="print-hidden"><button type="button" className="icon-button danger-icon" onClick={() => removeMeasurementRow(row.id)} title="Remover ponto"><Trash2 size={14} /></button></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>}

      {printPreview && <TechnicalSheetPrintDocument
        revision={editor}
        product={currentProduct}
        company={auth.activeCompany}
        materials={materials}
        responsibleName={user.displayName}
        onClose={() => setPrintPreview(false)}
      />}

      {editor.blocos.checklist && <section className="panel ft-checklist-panel">
        <div className="panel-head">
          <div><span className="section-kicker">Verificação técnica</span><h3>Checklist da revisão</h3></div>
          <span className="count-badge">{editor.checklist.length}</span>
        </div>

        {editable && <div className="measurement-toolbar print-hidden">
          <button type="button" className="secondary-button compact" onClick={addChecklistItem}>
            <Plus size={15} /> Item do checklist
          </button>
        </div>}

        {editor.checklist.length === 0 ? (
          <div className="empty-state small-empty">
            <ListChecks size={28} />
            <strong>Checklist vazio</strong>
            <span>Adicione verificações que precisam acompanhar esta revisão.</span>
          </div>
        ) : (
          <div className="technical-checklist">
            {editor.checklist.map((item, index) => (
              <div className="technical-checklist-row" key={item.id}>
                <span className="check-index">{index + 1}</span>
                {editable ? (
                  <input
                    value={item.descricao}
                    onChange={(event) => updateChecklistItem(item.id, { descricao: event.target.value })}
                    placeholder="Ex.: Conferir acabamento final"
                  />
                ) : (
                  <strong>{item.descricao}</strong>
                )}
                <label className="required-check">
                  <input
                    type="checkbox"
                    checked={item.obrigatorio}
                    disabled={!editable}
                    onChange={(event) => updateChecklistItem(item.id, { obrigatorio: event.target.checked })}
                  />
                  Obrigatório
                </label>
                {editable && <button type="button" className="icon-button danger-icon print-hidden" onClick={() => removeChecklistItem(item.id)}><Trash2 size={14} /></button>}
              </div>
            ))}
          </div>
        )}
      </section>}
    </>
  }

  return <>
    <section className="page-intro">
      <div><span className="section-kicker">Engenharia / padronização</span><h2>Passaporte Digital do Produto</h2><p>Ficha Técnica mestre com revisão, referências visuais, materiais, medidas, checklist e sequência operacional com POP.</p></div>
    </section>

    <section className="panel ft-create-panel">
      <div>
        <span className="section-kicker">{canEditSheet?'Novo passaporte ou nova revisão':'Consulta de fichas técnicas'}</span>
        <h3>{canEditSheet?'Selecione um produto ou cadastre um novo':'Selecione um produto para consultar'}</h3>
        <p className="helper-text">{canEditSheet?'Se já existir uma revisão em rascunho, ela será reaberta. Se o produto ainda não existir, cadastre-o aqui e a REV 01 será aberta automaticamente.':'Seu perfil permite consultar as fichas existentes, sem criar ou editar revisões.'}</p>
      </div>
      <div className="ft-create-product-actions">
        <div className="inline-form">
          <select value={selectedProductCode} onChange={(e) => setSelectedProductCode(e.target.value)}>
            <option value="">Selecione...</option>
            {products.filter((product) => product.status === 'ativo' && !product.excluido).map((product) => <option key={product.id} value={product.codigo}>{product.codigo} — {product.descricao}</option>)}
          </select>
          <button className="primary-button" disabled={!selectedProduct || busy} onClick={() => selectedProduct && openOrCreate(selectedProduct)}>
            {busy ? <Loader2 className="spin" size={16} /> : <Plus size={16} />} Abrir ficha
          </button>
        </div>
        {canEditSheet&&<><span className="ft-create-product-divider">ou</span>
        <button className="secondary-button ft-new-product-button" type="button" onClick={openQuickProduct}>
          <PackagePlus size={17} /> Cadastrar novo produto
        </button></>}
        {auth.activeMembership.perfis.some(r=>['admin','engenharia'].includes(r))&&<label className="secondary-button ft-import-button">Importar ficha (.json)<input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value='';if(f)void importFile(f)}}/></label>}
      </div>
    </section>

    {localError && <div className="form-error page-message">{localError}</div>}
    {error && <div className="form-error page-message">{error}</div>}
    {loading || productsLoading ? <div className="loading-panel"><Loader2 className="spin" size={25} /> Carregando fichas...</div> :
      <div className="cards-list">{visibleSummaries.length === 0 ? <section className="panel"><div className="empty-state"><FileText size={30} /><strong>Nenhuma Ficha Técnica criada</strong><span>Cadastre um produto e abra a primeira revisão.</span></div></section> : visibleSummaries.map((summary) => <button className="sheet-card sheet-card-button" key={summary.id} onClick={() => openSummary(summary)}><div className="sheet-head"><span className="sheet-icon"><FileText size={21} /></span><div><span className="op-number">{summary.produtoCodigo}</span><h3>{summary.produtoDescricao}</h3><small>{summary.revisaoRascunho ? `REV ${String(summary.revisaoRascunho).padStart(2, '0')} em trabalho` : summary.revisaoVigente ? `REV ${String(summary.revisaoVigente).padStart(2, '0')} vigente` : 'Sem revisão vigente'}</small></div><Status status={summary.status === 'padrao' ? 'padrao' : summary.status === 'em_validacao' ? 'em_validacao' : 'rascunho'} /></div></button>)}</div>}

    {productModal && <div className="modal-backdrop" role="presentation" onMouseDown={() => !busy && setProductModal(false)}>
      <section className="modal-card quick-product-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="section-kicker">Produto + Ficha Técnica</span>
            <h2>Cadastrar novo produto</h2>
            <p>Crie o produto sem sair do Passaporte Digital. Ao salvar, a REV 01 será aberta automaticamente.</p>
          </div>
          <button className="modal-close" type="button" disabled={busy} onClick={() => setProductModal(false)}><X size={18} /></button>
        </div>

        <div className="quick-product-flow">
          <div className="quick-product-step"><span>1</span><div><strong>Produto</strong><small>Código e identificação</small></div></div>
          <div className="quick-product-step"><span>2</span><div><strong>Ficha Técnica</strong><small>REV 01 em rascunho</small></div></div>
        </div>

        <div className="form-grid quick-product-form">
          <label className="span-2"><span>Descrição do produto *</span><input autoFocus value={quickProductDescription} onChange={(e) => setQuickProductDescription(e.target.value)} placeholder="Ex.: Polo masculina azul marinho" /></label>

          {productCodeStrategy.tipo === 'manual' && <label className="span-2"><span>Código do produto *</span><input value={quickManualCode} onChange={(e) => setQuickManualCode(e.target.value)} placeholder="Ex.: POLO-001" /></label>}

          {productCodeStrategy.tipo === 'externo' && <label className="span-2"><span>Código externo *</span><input data-preserve-case value={quickExternalCode} onChange={(e) => setQuickExternalCode(e.target.value)} placeholder="Código utilizado pela empresa" /></label>}

          {productCodeStrategy.tipo === 'sequencial' && <div className="info-banner span-2"><Info size={18} /><div><strong>Código automático</strong><span>O próximo código será gerado ao salvar, seguindo a estratégia sequencial configurada.</span></div></div>}

          {productCodeStrategy.tipo === 'segmentado' && [...productCodeStrategy.segmentos].sort((a,b) => a.ordem-b.ordem).map((segment) => <label key={segment.id}><span>{segment.nome}{segment.obrigatorio ? ' *' : ''}</span><input maxLength={segment.tamanho} value={quickSegmentValues[segment.id] ?? ''} onChange={(e) => setQuickSegmentValues({ ...quickSegmentValues, [segment.id]: e.target.value })} placeholder={`${segment.tamanho} caractere(s)`} /></label>)}

          <label><span>Família / linha</span><input value={quickProductFamily} onChange={(e) => setQuickProductFamily(e.target.value)} placeholder="Ex.: Uniformes" /></label>
          <label><span>Modelo</span><input value={quickProductModel} onChange={(e) => setQuickProductModel(e.target.value)} placeholder="Ex.: Polo masculina" /></label>
          <label className="span-2"><span>Cor inicial</span><input value={quickProductColor} onChange={(e) => setQuickProductColor(e.target.value)} placeholder="Ex.: Azul marinho" /></label>
        </div>

        {localError && <div className="form-error">{localError}</div>}

        <div className="modal-actions">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => setProductModal(false)}>Cancelar</button>
          <button type="button" className="primary-button" disabled={busy || !quickProductDescription.trim()} onClick={() => void createProductAndOpenSheet()}>
            {busy ? <Loader2 className="spin" size={16} /> : <Plus size={16} />} Criar produto e abrir Ficha Técnica
          </button>
        </div>
      </section>
    </div>}
  </>
}

function Status({ status }: { status: TechnicalRevision['status'] }) {
  const tone = status === 'padrao' ? 'green' : status === 'em_validacao' ? 'blue' : status === 'obsoleta' ? 'slate' : 'amber'
  return <span className={`status status-${tone}`}>{statusLabel(status)}</span>
}

function statusLabel(status: string) {
  if (status === 'padrao') return 'Padrão'
  if (status === 'em_validacao') return 'Em validação'
  if (status === 'obsoleta') return 'Obsoleta'
  return 'Rascunho'
}
