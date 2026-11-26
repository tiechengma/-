import { mkdir, copyFile, cp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const output = new URL('./public/scan-v1/', import.meta.url);
await mkdir(output, { recursive: true });
const packageDir = name => path.dirname(require.resolve(`${name}/package.json`));
for (const [name, license] of [['tesseract.js', 'LICENSE.md'], ['tesseract.js-core', 'LICENSE'], ['pdfjs-dist', 'LICENSE']]) {
  await copyFile(path.join(packageDir(name), license), new URL(`${name}-LICENSE.txt`, output));
}
await copyFile(path.join(packageDir('tesseract.js'), 'dist/worker.min.js'), new URL('worker.min.js', output));
for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
  for (const suffix of ['wasm.js', 'wasm']) {
    const name = `tesseract-core-${variant}.${suffix}`;
    await copyFile(path.join(packageDir('tesseract.js-core'), name), new URL(name, output));
  }
}
await copyFile(path.join(packageDir('@tesseract.js-data/eng'), '4.0.0_best_int/eng.traineddata.gz'), new URL('eng.traineddata.gz', output));
await copyFile(path.join(packageDir('pdfjs-dist'), 'legacy/build/pdf.worker.min.mjs'), new URL('pdf.worker.min.mjs', output));
for (const name of ['cmaps', 'standard_fonts', 'wasm']) {
  await cp(path.join(packageDir('pdfjs-dist'), name), new URL(name + '/', output), { recursive: true });
}
console.log('Local receipt scanning assets prepared.');
