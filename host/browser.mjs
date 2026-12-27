import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    import * as DOM from 'react-dom'
    import * as jsx from 'react/jsx-runtime'
    let apply
    window.__ModuleLoader__={load:({factory})=>{
      apply=factory(name=>({react:React,'react-dom':DOM,'react/jsx-runtime':jsx})[name]).apply
    }}
    require('./dsh/profiles/matrix/node_modules/dsh-api-rate-backoff-sim/lib/client.js')
    const root=createRoot(document.body.appendChild(document.createElement('main')))
    apply({effect:f=>f(),get:()=>undefined,slots:{
      inject:(name,f)=>f(),
      register:(slot,Component)=>{
        if(slot.name==='sidebar.right.pane.tab') root.render(React.createElement(Component))
        return ()=>{}
      }
    }})
  `,
  },
  nodePaths: [join(import.meta.dirname, 'node_modules')],
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch({
  channel: process.platform === 'win32' ? 'msedge' : 'chrome',
  headless: true,
  chromiumSandbox: true,
  timeout: 15000,
});
try {
  const page = await browser.newPage({
    offline: true,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (r) => r.abort());
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.getByText(/500\/1M req/).waitFor();
  await page.getByRole('textbox').fill('99.9');
  await page.getByText(/1000\/1M req/).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
