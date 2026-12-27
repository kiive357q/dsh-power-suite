import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { exercise, requests } from './interactions.mjs';

const { plugins } = JSON.parse(readFileSync('CATALOG.json'));
const shell = (
  await build({
    stdin: {
      resolveDir: import.meta.dirname,
      contents: `
  import React from 'react'
  import {createRoot} from 'react-dom/client'
  import * as DOM from 'react-dom'
  import * as jsx from 'react/jsx-runtime'
  const modules={react:React,'react-dom':DOM,'react/jsx-runtime':jsx}
  const roots=[],cleanups=[]
  window.disposePanel=()=>{
    for(const root of roots)root.unmount()
    for(const cleanup of cleanups.reverse())cleanup()
  }
  window.__ModuleLoader__={load:({id,factory})=>{
    window.loadedId=id
    const plugin=factory(name=>modules[name])
    plugin.apply({
      effect:f=>{const dispose=f();if(typeof dispose==='function')cleanups.push(dispose);return dispose},
      get:()=>undefined,
      slots:{inject:(name,f)=>f(),register:(slot,Component)=>{
        const target={'sidebar.right.pane.tab':'main','conversation.input.right':'nav','shell.overlay':'aside'}[slot.name]
        if(target){
          const root=createRoot(document.querySelector(target))
          roots.push(root)
          root.render(React.createElement(Component,slot.inject?.()??{}))
        }
        return ()=>{}
      }}
    })
  }}
  `,
    },
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
).outputFiles[0].text;

const browser = await chromium.launch({
  channel: process.platform === 'win32' ? 'msedge' : 'chrome',
  headless: true,
  chromiumSandbox: true,
  timeout: 15000,
});
const results = [];
async function check(p) {
  const key = p.name.slice(4);
  const page = await browser.newPage({
    offline: true,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(1800);
  const row = {
    start: performance.now(),
    name: p.name,
    domain: p.domain,
    mount: false,
    modal: null,
    ui: null,
    errors: 0,
    blocked: 0,
  };
  results.push(row);
  page.on('pageerror', () => row.errors++);
  page.on('console', (msg) => {
    if (msg.type() === 'error') row.errors++;
  });
  let phase = 'mount';
  try {
    await page.route('**/*', (route) => {
      if (
        route.request().isNavigationRequest() &&
        route.request().url() === 'https://fixture.invalid/'
      )
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><nav></nav><main></main><aside></aside>',
        });
      row.blocked++;
      const request = route.request();
      const url = new URL(request.url());
      if (
        url.origin !== 'https://fixture.invalid' ||
        !p.httpRoutes.some(
          (r) => url.pathname === r || url.pathname.startsWith(r + '/'),
        )
      ) {
        row.errors++;
        return route.abort();
      }
      const expected =
        phase === 'interaction' &&
        requests[key] === request.method() + ' ' + url.pathname;
      return route.fulfill({
        status: 200,
        json: {
          ok: false,
          error: expected ? 'Fixture refused request' : 'Offline fixture',
        },
      });
    });
    await page.goto('https://fixture.invalid/');
    await page.addScriptTag({ content: shell });
    await page.addScriptTag({
      path: join('dsh/profiles/matrix/node_modules', p.name, 'lib/client.js'),
    });
    await page.locator('main > *').first().waitFor();
    assert.equal(await page.evaluate(() => window.loadedId), p.name);
    const panel = page.locator('main');
    assert((await panel.innerText()).trim());
    row.mount = true;
    phase = 'modal';
    row.modal = false;
    const close = page
      .locator('body > div')
      .getByRole('button', { name: '×', exact: true });
    await page.locator('nav button').click();
    await close.click();
    await close.waitFor({ state: 'detached' });
    row.modal = true;
    phase = 'interaction';
    row.kind = await exercise(p.name.slice(4), panel);
    row.ui = Boolean(row.kind);
  } catch (error) {
    row.failure =
      phase +
      ':' +
      (error.name === 'TimeoutError'
        ? 'timeout'
        : error.code === 'ERR_ASSERTION'
          ? 'assertion'
          : 'exception');
    if (phase === 'interaction') row.ui = false;
  } finally {
    await page
      .evaluate(() => window.disposePanel?.())
      .catch(() => row.errors++);
    await page.close();
    row.ms = Math.round(performance.now() - row.start);
    delete row.start;
    writeFileSync('ui.json', JSON.stringify(results));
  }
}
try {
  for (const p of plugins) await check(p);
} finally {
  await browser.close();
  assert(!browser.isConnected());
}
