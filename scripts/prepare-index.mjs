import { copyFile } from 'node:fs/promises'

await copyFile(new URL('../index.source.html', import.meta.url), new URL('../index.html', import.meta.url))

await copyFile(new URL('../src/vitallice/index.source.html', import.meta.url), new URL('../vitallice/index.html', import.meta.url))
