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

// src/index.mjs
var name = "license-header-gen";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/spdx-gen-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/spdx-gen-api".length) || "/";
        if (req.method === "GET" && sub === "/render") {
          const id = url.searchParams.get("id") || "MIT";
          const holder = url.searchParams.get("holder") || "Contributors";
          const year = url.searchParams.get("year") || String((/* @__PURE__ */ new Date()).getUTCFullYear());
          const commentStyle = url.searchParams.get("style") || "//";
          sendJson(res, 200, { ok: true, ...renderLicenseBundle(id, { year, holder, commentStyle }), available: Object.keys(SPDX_CATALOG) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "license-header-gen: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "spdx",
      description: "Generate SPDX source header & LICENSE text offline (MIT, Apache-2.0, BSD-3-Clause, ISC, MPL-2.0, GPL-3.0-only, zero tokens)",
      input: "<spdx-id> [holder] [year]",
      handler: async (inv) => {
        const parts = String(inv?.rawInput ?? "").trim().split(/\s+/).filter(Boolean);
        const id = parts[0] || "MIT";
        const year = parts[2] || String((/* @__PURE__ */ new Date()).getUTCFullYear());
        const holder = parts[1] || "Contributors";
        try {
          const b = renderLicenseBundle(id, { year, holder });
          return {
            kind: "success",
            text: `${b.id} (${b.category}, patentGrant=${b.patentGrant})

Source Header:
${b.header}

LICENSE:
${b.licenseText}`
          };
        } catch (err) {
          return { kind: "error", text: err.message };
        }
      }
    }), "license-header-gen: /spdx");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
