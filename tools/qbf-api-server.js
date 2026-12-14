/*!
 * QRH · QBF API Server
 *
 * 一个零依赖的本地 API：接收 QBF 题库、保存为 JSON，并返回可被 QRH
 * 「从 API / URL 自动导入」直接拉取的地址。
 *
 * 用法：
 *   node tools/qbf-api-server.js --port 8787 --data ./data/banks
 *   node tools/qbf-api-server.js --port 8787 --token 你的写入令牌
 *
 * 接口：
 *   GET    /api/health
 *   GET    /api/banks
 *   POST   /api/banks          body = QBF JSON
 *   GET    /api/banks/:id
 *   DELETE /api/banks/:id     需要 token（如果启动时设置了）
 */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const QBF = require("../qbf.js");

const VERSION = "1.0.0";
const MAX_BODY = 5 * 1024 * 1024;

function argValue(args, name, fallback) {
  const index = args.indexOf(name);
  if (index >= 0 && args[index + 1]) return args[index + 1];
  return fallback;
}

function idToFile(dataDir, id) {
  return path.join(dataDir, Buffer.from(String(id), "utf8").toString("base64url") + ".qbf.json");
}

function publicBankUrl(req, id) {
  const host = req.headers.host || "127.0.0.1";
  return "http://" + host + "/api/banks/" + encodeURIComponent(id);
}

function sendJson(res, status, value, extraHeaders) {
  const body = JSON.stringify(value);
  res.writeHead(
    status,
    Object.assign(
      {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*"
      },
      extraHeaders || {}
    )
  );
  res.end(body);
}

function sendError(res, status, message, details) {
  sendJson(res, status, {
    ok: false,
    error: message,
    ...(details ? { details } : {})
  });
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    let size = 0;
    const chunks = [];
    req.on("data", function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("请求体超过 5 MB"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", function () {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

function unauthorized(res) {
  sendJson(res, 401, { ok: false, error: "需要有效的 Authorization: Bearer <token>" });
}

function createApiServer(options) {
  const opts = options || {};
  const dataDir = path.resolve(opts.dataDir || path.join(__dirname, "..", "data", "banks"));
  const token = String(opts.token || "");
  fs.mkdirSync(dataDir, { recursive: true });

  function hasWriteAuth(req) {
    if (!token) return true;
    return req.headers.authorization === "Bearer " + token;
  }

  return http.createServer(async function (req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const requestUrl = new URL(req.url || "/", "http://localhost");
    const pathname = requestUrl.pathname;

    try {
      if (req.method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { ok: true, service: "qrh-api", version: VERSION });
        return;
      }

      if (req.method === "GET" && pathname === "/api/banks") {
        const banks = fs
          .readdirSync(dataDir)
          .filter(function (name) {
            return name.endsWith(".qbf.json");
          })
          .map(function (name) {
            try {
              const value = JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
              return {
                id: value.id,
                title: value.meta && value.meta.title ? value.meta.title : value.id,
                questions: Array.isArray(value.questions) ? value.questions.length : 0,
                url: "/api/banks/" + encodeURIComponent(value.id)
              };
            } catch (error) {
              return null;
            }
          })
          .filter(Boolean)
          .sort(function (a, b) {
            return String(a.title).localeCompare(String(b.title), "zh-CN");
          });
        sendJson(res, 200, { ok: true, banks: banks });
        return;
      }

      if (req.method === "POST" && pathname === "/api/banks") {
        if (!hasWriteAuth(req)) {
          unauthorized(res);
          return;
        }
        let body;
        try {
          body = await readBody(req);
        } catch (error) {
          sendError(res, 413, error.message);
          return;
        }
        let data;
        try {
          data = JSON.parse(body);
        } catch (error) {
          sendError(res, 400, "请求体不是有效 JSON");
          return;
        }
        if (data && typeof data === "object" && !Array.isArray(data)) {
          if (data.bank && typeof data.bank === "object") data = data.bank;
          else if (data.data && typeof data.data === "object") data = data.data;
        }
        const checked = QBF.validate(data);
        if (!checked.ok) {
          sendJson(res, 422, {
            ok: false,
            error: "QBF 校验失败",
            details: checked.errors
          });
          return;
        }
        const file = idToFile(dataDir, data.id);
        const temp = file + ".tmp-" + process.pid + "-" + Date.now();
        fs.writeFileSync(temp, JSON.stringify(data, null, 2), "utf8");
        fs.renameSync(temp, file);
        sendJson(res, 201, {
          ok: true,
          id: data.id,
          title: data.meta.title,
          questions: data.questions.length,
          path: "/api/banks/" + encodeURIComponent(data.id),
          importUrl: publicBankUrl(req, data.id)
        });
        return;
      }

      const match = /^\/api\/banks\/([^/]+)$/.exec(pathname);
      if (match) {
        const id = decodeURIComponent(match[1]);
        const file = idToFile(dataDir, id);
        if (req.method === "GET") {
          if (!fs.existsSync(file)) {
            sendError(res, 404, "题库不存在");
            return;
          }
          const raw = fs.readFileSync(file, "utf8");
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": 'inline; filename="' + id.replace(/[^\w.-]/g, "_") + '.qbf.json"',
            "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": "*"
          });
          res.end(raw);
          return;
        }
        if (req.method === "DELETE") {
          if (!hasWriteAuth(req)) {
            unauthorized(res);
            return;
          }
          if (!fs.existsSync(file)) {
            sendError(res, 404, "题库不存在");
            return;
          }
          fs.unlinkSync(file);
          sendJson(res, 200, { ok: true, id: id });
          return;
        }
        sendError(res, 405, "Method Not Allowed");
        return;
      }

      if (pathname === "/") {
        sendJson(res, 200, {
          ok: true,
          service: "qrh-api",
          version: VERSION,
          endpoints: ["GET /api/health", "GET /api/banks", "POST /api/banks", "GET /api/banks/:id", "DELETE /api/banks/:id"]
        });
        return;
      }

      sendError(res, 404, "Not Found");
    } catch (error) {
      console.error("[QRH API]", error);
      sendError(res, 500, error.message || "Internal Server Error");
    }
  });
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const host = argValue(args, "--host", process.env.QRH_API_HOST || "127.0.0.1");
  const port = Number(argValue(args, "--port", process.env.QRH_API_PORT || "8787"));
  const dataDir = path.resolve(argValue(args, "--data", process.env.QRH_API_DATA || path.join(__dirname, "..", "data", "banks")));
  const token = argValue(args, "--token", process.env.QRH_API_TOKEN || "");
  const server = createApiServer({ dataDir, token });
  server.listen(port, host, function () {
    console.log("QRH API listening on http://" + host + ":" + port);
    console.log("Data: " + dataDir);
    console.log("Write token: " + (token ? "enabled" : "disabled"));
    console.log("Open QRH with: index.html?import=" + encodeURIComponent("http://" + host + ":" + port + "/api/banks/<id>"));
  });
}

module.exports = { createApiServer, VERSION, MAX_BODY };
