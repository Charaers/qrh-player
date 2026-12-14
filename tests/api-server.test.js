/*!
 * QRH · QBF API Server 单元测试
 * 运行：node tests/api-server.test.js
 */
"use strict";

const assert = require("node:assert");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApiServer } = require("../tools/qbf-api-server.js");

const bank = {
  format: "qbf",
  version: "1.0",
  id: "bank.api.test",
  meta: { title: "API 单元测试", subject: "测试", language: "zh-CN" },
  questions: [
    { id: "q001", type: "judge", stem: "API 可用", answer: true }
  ]
};

function request(port, method, pathname, body, headers) {
  return new Promise(function (resolve, reject) {
    const req = http.request(
      {
        host: "127.0.0.1",
        port: port,
        method: method,
        path: pathname,
        headers: Object.assign({}, body ? { "Content-Type": "application/json" } : {}, headers || {})
      },
      function (res) {
        let raw = "";
        res.setEncoding("utf8");
        res.on("data", function (chunk) {
          raw += chunk;
        });
        res.on("end", function () {
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch (error) {
            /* 保留 raw */
          }
          resolve({ status: res.statusCode, headers: res.headers, body: json, raw: raw });
        });
      }
    );
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

(async function main() {
  let passed = 0;
  let failed = 0;

  function check(name, condition, detail) {
    if (condition) {
      passed += 1;
      console.log("  ok  " + name);
    } else {
      failed += 1;
      console.error("  FAIL " + name + (detail ? " — " + detail : ""));
    }
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qrh-api-"));
  const server = createApiServer({ dataDir: dir, token: "test-token" });
  await new Promise(function (resolve) {
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;

  try {
    let res = await request(port, "GET", "/api/health");
    check("health 正常", res.status === 200 && res.body.ok === true);

    res = await request(port, "POST", "/api/banks", bank);
    check("无 token 拒绝写入", res.status === 401);

    res = await request(port, "POST", "/api/banks", bank, { Authorization: "Bearer test-token" });
    check("带 token 可写入", res.status === 201 && res.body.id === bank.id, JSON.stringify(res.body));
    check("返回 importUrl", typeof res.body.importUrl === "string" && res.body.importUrl.indexOf("/api/banks/") >= 0);

    res = await request(port, "GET", "/api/banks/" + encodeURIComponent(bank.id));
    check("可拉取 QBF", res.status === 200 && res.body.id === bank.id);
    check("允许 CORS", res.headers["access-control-allow-origin"] === "*");

    res = await request(port, "GET", "/api/banks");
    check("题库列表", res.status === 200 && res.body.banks.length === 1);

    const invalid = JSON.parse(JSON.stringify(bank));
    delete invalid.questions;
    res = await request(port, "POST", "/api/banks", invalid, { Authorization: "Bearer test-token" });
    check("无效 QBF 返回 422", res.status === 422 && res.body.ok === false);

    res = await request(port, "DELETE", "/api/banks/" + encodeURIComponent(bank.id));
    check("无 token 拒绝删除", res.status === 401);

    res = await request(port, "DELETE", "/api/banks/" + encodeURIComponent(bank.id), null, {
      Authorization: "Bearer test-token"
    });
    check("带 token 可删除", res.status === 200 && res.body.ok === true);
  } finally {
    await new Promise(function (resolve) {
      server.close(resolve);
    });
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log("\n" + (failed ? "FAILED" : "PASSED") + ": " + passed + " passed, " + failed + " failed\n");
  if (failed) process.exitCode = 1;
})().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
