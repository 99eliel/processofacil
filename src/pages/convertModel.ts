import { LoadingManager, Mesh, MeshStandardMaterial } from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

export async function convertModel(files: File[]): Promise<File> {
  const models = files.filter(f => /\.(glb|obj|fbx|stl)$/i.test(f.name))
  if (models.length !== 1) throw Error('Selecione exatamente um arquivo .glb, .obj, .fbx ou .stl e seus arquivos auxiliares.')
  const model = models[0]
  if (/\.glb$/i.test(model.name)) return model
  if (files.reduce((sum, f) => sum + f.size, 0) > 50 * 1024 * 1024) throw Error('Os arquivos juntos devem ter no máximo 50 MB.')
  const urls = new Map(files.map(f => [f.name.toLowerCase(), URL.createObjectURL(f)]))
  const manager = new LoadingManager()
  const missing: string[] = []
  manager.setURLModifier(url => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url
    const name = decodeURIComponent(url.split('/').pop() || '').toLowerCase()
    const local = urls.get(name)
    if (!local) { missing.push(name); throw Error(`Arquivo auxiliar não encontrado: ${name}. Selecione também as texturas e o arquivo .mtl.`) }
    return local
  })
  try {
    const loaded = new Promise<void>((resolve, reject) => { manager.onLoad = () => resolve(); manager.onError = url => reject(Error('Não foi possível carregar a textura: ' + url)) })
    manager.itemStart("conversion")
    let object
    if (/\.obj$/i.test(model.name)) {
      const text = await model.text()
      const mtlNames = [...text.matchAll(/^\s*mtllib\s+(.+)$/gmi)].map(m => m[1].trim())
      const mtl = files.find(f => f.name.toLowerCase() === mtlNames[0]?.split(/[\\/]/).pop()?.toLowerCase())
      if (mtlNames.length && !mtl) throw Error('Selecione também o arquivo de materiais ' + mtlNames[0] + ' e as texturas correspondentes.')
      const loader = new OBJLoader(manager)
      if (mtl) { const materials = new MTLLoader(manager).parse(await mtl.text(), ''); materials.preload(); loader.setMaterials(materials) }
      object = loader.parse(text)
    } else if (/\.fbx$/i.test(model.name)) object = new FBXLoader(manager).parse(await model.arrayBuffer(), '')
    else object = new Mesh(new STLLoader().parse(await model.arrayBuffer()), new MeshStandardMaterial({ color: 0xb0b8bf }))
    if (missing.length) throw Error('Arquivos auxiliares ausentes: ' + missing.join(', '))
    manager.itemEnd("conversion")
    await loaded
    const output = await new GLTFExporter().parseAsync(object, { binary: true, onlyVisible: false })
    if (!(output instanceof ArrayBuffer)) throw Error('Não foi possível converter o modelo.')
    return new File([output], model.name.replace(/\.[^.]+$/, '.glb'), { type: 'model/gltf-binary' })
  } finally { for (const url of urls.values()) URL.revokeObjectURL(url) }
}
