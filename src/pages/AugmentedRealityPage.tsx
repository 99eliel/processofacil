import { useEffect, useState } from 'react'
import '@google/model-viewer'
import { Box, Smartphone, Trash2, Upload } from 'lucide-react'
import type { Product } from '../domain/types'
import { useTenantCollection } from '../hooks/useTenantCollection'
import { productModelUrl, removeProductModel, saveProductModel } from '../firebase/productModelRepository'
import { useSystem } from '../system/SystemProvider'
import './augmented-reality.css'

export default function AugmentedRealityPage({ notify }: { notify: (message: string) => void }) {
  const { activeCompany, activeMembership, user } = useSystem()
  const company = activeCompany?.id
  const { items, loading, error } = useTenantCollection<Product>(company, 'produtos', 'descricao')
  const [code, setCode] = useState('')
  const [url, setUrl] = useState('')
  const [modelError, setModelError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const products = items.filter(product => !product.excluido && product.status !== 'inativo')
  const product = products.find(item => item.codigo === code)
  const model = product?.modelo3d
  const canEdit = activeMembership.perfis.some(role => ['admin', 'engenharia'].includes(role))
  useEffect(() => {
    let current = true
    setUrl(''); setModelError('')
    if (model?.path) productModelUrl(model.path).then(value => { if (current) setUrl(value) }).catch(() => { if (current) setModelError('Não foi possível carregar o modelo. Confira sua conexão e as permissões de armazenamento.') })
    return () => { current = false }
  }, [model?.path])
  async function upload(file: File) {
    if (!company || !product || !canEdit) return
    setBusy(true); setProgress(0); setModelError('')
    try { await saveProductModel(company, product.codigo, user.uid, file, setProgress); notify('Modelo 3D vinculado ao produto!') }
    catch (e) { setModelError(e instanceof Error ? e.message : 'Não foi possível enviar o modelo.') }
    finally { setBusy(false) }
  }
  async function remove() {
    if (!company || !product || !canEdit || !window.confirm('Remover o modelo 3D deste produto?')) return
    setBusy(true); setModelError('')
    try { await removeProductModel(company, product.codigo, user.uid); notify('Modelo removido do produto.') }
    catch (e) { setModelError(e instanceof Error ? e.message : 'Não foi possível remover o modelo.') }
    finally { setBusy(false) }
  }
  return <section className="pf-ar">
    <div className="pf-ar-heading"><span><Box size={22}/> PRODUTOS EM 3D</span><h1>Realidade Aumentada</h1><p>Escolha um produto, envie seu modelo 3D e visualize-o em detalhes ou no ambiente pelo celular.</p></div>
    <div className="pf-ar-card">
      <label className="pf-ar-select"><strong>Produto cadastrado</strong><select value={code} disabled={busy || loading} onChange={e => setCode(e.target.value)}><option value="">{loading ? 'Carregando produtos...' : 'Selecione um produto'}</option>{products.map(item => <option key={item.id} value={item.codigo}>{item.codigo} — {item.descricao}</option>)}</select></label>
      {error && <p role="alert" className="pf-ar-error">{error}</p>}
      {!loading && !products.length && <p>Cadastre um produto na Ficha Técnica para começar.</p>}
      {product && <>
        <div className="pf-ar-viewer">{url ? <model-viewer key={url} src={url} alt={`Modelo 3D de ${product.descricao}`} camera-controls auto-rotate ar ar-modes="webxr scene-viewer quick-look" shadow-intensity="1" onError={() => setModelError('Não foi possível visualizar este modelo. Verifique se o arquivo GLB está completo e válido.')}><button slot="ar-button" className="pf-ar-action"><Smartphone size={18}/> Ver no meu ambiente</button></model-viewer> : <div className="pf-ar-placeholder"><Box size={42}/><strong>{model ? 'Carregando modelo...' : 'Nenhum modelo vinculado'}</strong><span>Envie um arquivo 3D para visualizar este produto.</span></div>}</div>
        {model && <p className="pf-ar-file">Modelo: <strong>{model.nome}</strong> · {(model.tamanho / 1024 / 1024).toFixed(1)} MB</p>}
        {modelError && <p role="alert" className="pf-ar-error">{modelError}</p>}
        {canEdit && <div className="pf-ar-actions"><label className="primary-button pf-ar-upload"><Upload size={17}/>{busy ? `Enviando... ${progress}%` : model ? 'Trocar modelo' : 'Enviar modelo 3D'}<input type="file" accept=".glb,model/gltf-binary" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.currentTarget.value = ''; if (file) void upload(file) }}/></label>{model && <button type="button" className="secondary-button" disabled={busy} onClick={() => void remove()}><Trash2 size={17}/> Remover modelo</button>}</div>}
        {!canEdit && <p>Somente administradores e engenharia podem enviar ou remover modelos.</p>}
        <p className="pf-ar-hint">Use um arquivo <strong>.glb</strong> completo, com texturas incorporadas, de até 50 MB. No celular compatível, toque em “Ver no meu ambiente”. A disponibilidade depende do aparelho e navegador; no computador é possível girar e ampliar o modelo 3D.</p>
      </>}
    </div>
  </section>
}
