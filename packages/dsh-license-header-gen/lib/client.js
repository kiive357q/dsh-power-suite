window.__ModuleLoader__.load({id:"dsh-license-header-gen",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/spdx-core.mjs
var SPDX_CATALOG = {
  MIT: {
    name: "MIT License",
    category: "Permissive",
    patentGrant: false,
    render: (year, holder) => `MIT License

Copyright (c) ${year} ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`
  },
  "Apache-2.0": {
    name: "Apache License 2.0",
    category: "Permissive (with Patent Grant)",
    patentGrant: true,
    render: (year, holder) => `Copyright ${year} ${holder}

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.`
  },
  "BSD-3-Clause": {
    name: "BSD 3-Clause License",
    category: "Permissive",
    patentGrant: false,
    render: (year, holder) => `BSD 3-Clause License

Copyright (c) ${year}, ${holder}
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors
   may be used to endorse or promote products derived from this software
   without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED.`
  },
  ISC: {
    name: "ISC License",
    category: "Permissive",
    patentGrant: false,
    render: (year, holder) => `ISC License

Copyright (c) ${year}, ${holder}

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS.`
  },
  "MPL-2.0": {
    name: "Mozilla Public License 2.0",
    category: "Weak Copyleft (File-level)",
    patentGrant: true,
    render: (year, holder) => `Copyright (c) ${year} ${holder}

This Source Code Form is subject to the terms of the Mozilla Public
License, v. 2.0. If a copy of the MPL was not distributed with this
file, You can obtain one at https://mozilla.org/MPL/2.0/.`
  },
  "GPL-3.0-only": {
    name: "GNU General Public License v3.0",
    category: "Strong Copyleft",
    patentGrant: true,
    render: (year, holder) => `Copyright (C) ${year} ${holder}

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, version 3 of the License.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.`
  },
  Unlicense: {
    name: "The Unlicense",
    category: "Public Domain",
    patentGrant: false,
    render: () => `This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or distribute this
software, either in source code form or as a compiled binary, for any purpose,
commercial or non-commercial, and by any means.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.`
  }
};
function resolveSpdxId(raw) {
  const target = String(raw || "MIT").trim().toLowerCase();
  return Object.keys(SPDX_CATALOG).find((k) => k.toLowerCase() === target) || null;
}
function renderSpdxHeader(spdxId, { year = (/* @__PURE__ */ new Date()).getUTCFullYear(), holder = "Contributors", commentStyle = "//" } = {}) {
  const id = resolveSpdxId(spdxId) || "MIT";
  const lines = [
    `SPDX-FileCopyrightText: ${year} ${holder}`,
    `SPDX-License-Identifier: ${id}`
  ];
  if (commentStyle === "/*") {
    return ["/*", ...lines.map((l) => ` * ${l}`), " */"].join("\n");
  }
  const prefix = commentStyle === "#" ? "#" : commentStyle === "--" ? "--" : "//";
  return lines.map((l) => `${prefix} ${l}`).join("\n");
}
function renderLicenseBundle(spdxId, { year = (/* @__PURE__ */ new Date()).getUTCFullYear(), holder = "Contributors", commentStyle = "//" } = {}) {
  const id = resolveSpdxId(spdxId);
  if (!id) throw new Error(`Unknown SPDX license "${spdxId}". Supported: ${Object.keys(SPDX_CATALOG).join(", ")}`);
  const entry = SPDX_CATALOG[id];
  return {
    id,
    name: entry.name,
    category: entry.category,
    patentGrant: entry.patentGrant,
    header: renderSpdxHeader(id, { year, holder, commentStyle }),
    licenseText: entry.render(year, holder)
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-license-header-gen";
var TAB_KIND = "license-header-gen";
var inject = ["slots"];
function makeStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function ScaleIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "3", x2: "12", y2: "21" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 7h14M7 21h10" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M5 7l-2.5 6h5L5 7zM19 7l-2.5 6h5L19 7z" })
  ] });
}
function SpdxPanel({ onClose }) {
  const [spdxId, setSpdxId] = (0, import_react.useState)("MIT");
  const [holder, setHolder] = (0, import_react.useState)("Open Source Contributors");
  const [year, setYear] = (0, import_react.useState)(String((/* @__PURE__ */ new Date()).getUTCFullYear()));
  const [style, setStyle] = (0, import_react.useState)("//");
  const [notice, setNotice] = (0, import_react.useState)("");
  const bundle = (0, import_react.useMemo)(
    () => renderLicenseBundle(spdxId, { year, holder, commentStyle: style }),
    [spdxId, year, holder, style]
  );
  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`Copied ${label}.`);
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "spx-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "spx-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "SPDX License Generator" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "spx-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => copy(bundle.header, "SPDX header"), children: "Copy Header" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "spx-primary", onClick: () => copy(bundle.licenseText, "LICENSE text"), children: "Copy LICENSE" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "spx-chips", children: Object.keys(SPDX_CATALOG).map((id) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: spdxId === id ? "spx-primary" : "", onClick: () => setSpdxId(id), children: id }, id)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "spx-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", value: holder, onChange: (e) => setHolder(e.target.value), placeholder: "Copyright holder" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "text", className: "spx-yr", value: year, onChange: (e) => setYear(e.target.value), placeholder: "Year" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: style, onChange: (e) => setStyle(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "//", children: "// JS/TS/Go/Rust" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "#", children: "# Python/Shell/YAML" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "/*", children: "/* C/CSS/Java */" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "--", children: "-- SQL/Lua" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "spx-meta", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: bundle.name }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Category: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: bundle.category })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
        "Patent Grant: ",
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: bundle.patentGrant ? "Yes" : "No" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "spx-pre", children: bundle.header }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", { className: "spx-pre", children: bundle.licenseText }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "spx-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "spx-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "spx-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SpdxPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "spx-tbtn", title: "SPDX OSS License & Source Header Generator", "aria-label": "SPDX Generator", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScaleIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = ".spx-tbtn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; border: 0; border-radius: 6px;\n  background: transparent; color: inherit; cursor: pointer;\n}\n.spx-tbtn:hover { background: rgba(128,128,128,.16); }\n.spx-mask {\n  position: fixed; inset: 0; z-index: 9999; display: flex; align-items: center; justify-content: center;\n  background: rgba(10,12,18,.56); backdrop-filter: blur(2px);\n}\n.spx-modal {\n  width: min(740px, 94vw); max-height: 86vh; overflow: auto; border-radius: 12px;\n  background: var(--bg-primary, #14171f); color: var(--text-primary, #e7eaf0);\n  border: 1px solid rgba(148,163,184,.25); padding: 14px;\n}\n.spx-panel { display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; }\n.spx-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.spx-row, .spx-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }\n.spx-panel input, .spx-panel select {\n  font-size: 12px; padding: 5px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,.28);\n  background: rgba(15,23,42,.38); color: inherit;\n}\n.spx-row input { flex: 1; min-width: 140px; }\n.spx-row input.spx-yr { flex: 0 0 74px; min-width: 74px; }\n.spx-panel button {\n  border: 1px solid rgba(148,163,184,.3); border-radius: 6px; padding: 3px 9px;\n  background: rgba(148,163,184,.12); color: inherit; cursor: pointer; font-size: 12px;\n}\n.spx-panel button.spx-primary { background: #2563eb; border-color: #2563eb; color: #fff; }\n.spx-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 12px; opacity: .88; }\n.spx-pre {\n  margin: 0; padding: 9px; border-radius: 8px; max-height: 220px; overflow: auto;\n  background: rgba(15,23,42,.5); border: 1px solid rgba(148,163,184,.2);\n  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px;\n}\n.spx-notice { font-size: 11.5px; color: #38bdf8; }\n";
    document.head.appendChild(style);
    return () => style.remove();
  }, "license-header-gen: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "SPDX Gen",
      guide: [{ id: "license-header-gen", order: 68, title: () => "SPDX License Generator", description: () => "Standard OSS LICENSE text & multi-language SPDX header generator", icon: ScaleIcon }]
    });
  }, "license-header-gen: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SpdxPanel, {})
  )), "license-header-gen: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "license-header-gen-modal", order: 90, inject: () => ({ store }) },
    ModalHost
  )), "license-header-gen: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "license-header-gen-trigger", order: 33, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "license-header-gen: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map
