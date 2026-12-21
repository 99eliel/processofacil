import { doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage'
import { db, storage } from './config'

export type ProductModel = { path: string; nome: string; tamanho: number }
const MAX_BYTES = 50 * 1024 * 1024

export async function saveProductModel(company: string, code: string, uid: string, file: File, progress: (value: number) => void) {
  if (!file.name.toLowerCase().endsWith('.glb')) throw new Error('Selecione um modelo no formato .glb.')
  if (!file.size || file.size > MAX_BYTES) throw new Error('O modelo deve ter no máximo 50 MB.')
  const header = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  if (header.length !== 4 || header[0] !== 0x67 || header[1] !== 0x6c || header[2] !== 0x54 || header[3] !== 0x46) throw new Error('O arquivo não parece ser um modelo GLB válido.')
  const path = `empresas/${company}/modelos3d/${encodeURIComponent(code)}/${crypto.randomUUID()}.glb`
  const object = ref(storage, path)
  const task = uploadBytesResumable(object, file, { contentType: 'model/gltf-binary' })
  await new Promise<void>((resolve, reject) => task.on('state_changed', snap => progress(Math.round(snap.bytesTransferred / snap.totalBytes * 100)), reject, resolve))
  let oldPath = ''
  try {
    await runTransaction(db, async tx => {
      const product = doc(db, 'empresas', company, 'produtos', code)
      const snap = await tx.get(product)
      if (!snap.exists() || snap.data().excluido) throw new Error('Produto não encontrado ou excluído.')
      oldPath = snap.data().modelo3d?.path || ''
      tx.update(product, { modelo3d: { path, nome: file.name, tamanho: file.size }, alteradoEm: serverTimestamp(), alteradoPor: uid })
    })
  } catch (error) {
    // Uma falha de rede pode ocorrer depois da gravação. Preservar o arquivo evita quebrar o vínculo.
    throw error
  }
  if (oldPath && oldPath.startsWith(`empresas/${company}/modelos3d/${encodeURIComponent(code)}/`) && oldPath !== path) void deleteObject(ref(storage, oldPath)).catch(console.warn)
}

export async function productModelUrl(path: string) { return getDownloadURL(ref(storage, path)) }

export async function removeProductModel(company: string, code: string, uid: string) {
  let oldPath = ''
  await runTransaction(db, async tx => {
    const product = doc(db, 'empresas', company, 'produtos', code)
    const snap = await tx.get(product)
    if (!snap.exists()) throw new Error('Produto não encontrado.')
    oldPath = snap.data().modelo3d?.path || ''
    tx.update(product, { modelo3d: null, alteradoEm: serverTimestamp(), alteradoPor: uid })
  })
  if (oldPath && oldPath.startsWith(`empresas/${company}/modelos3d/${encodeURIComponent(code)}/`)) void deleteObject(ref(storage, oldPath)).catch(console.warn)
}
