import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDshPlugin } from '../../../scripts/shared-build.mjs';

export const buildOptions = {
  rootDir: join(dirname(fileURLToPath(import.meta.url)), '..'),
  cssFile: 'src/scaffold.css',
  cssDefine: '__SCAFFOLD_CSS__',
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await buildDshPlugin(buildOptions);
}
