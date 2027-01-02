
const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const Module = require("node:module")
const ts = require("typescript")
function load(file) {
  const code = ts.transpileModule(fs.readFileSync(file,"utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 }
  }).outputText
  const m = new Module(require("node:path").resolve(file), module)
  m.filename = require("node:path").resolve(file)
  m.paths = module.paths
  m._compile(code,m.filename)
  return m.exports
}
test("admin access fails closed and checks credentials", () => {
  const {isAdminRequest} = load("lib/admin-auth.ts")
  process.env.ADMIN_USERNAME="test-user"; process.env.ADMIN_PASSWORD="test-password"
  const headers = v => new Headers({authorization:"Basic "+Buffer.from(v).toString("base64")})
  assert.equal(isAdminRequest(headers("test-user:test-password")),true)
  assert.equal(isAdminRequest(headers("test-user:wrong")),false)
  delete process.env.ADMIN_PASSWORD
  assert.equal(isAdminRequest(headers("test-user:test-password")),false)
})
test("private passwords and access tokens are bound to the wrap", () => {
  const {hashPassword,passwordMatches,accessToken} = load("lib/wrap-access.ts")
  process.env.WRAP_ACCESS_SECRET="x".repeat(40)
  const hash=hashPassword("a private phrase")
  assert.notEqual(hash,"a private phrase")
  assert.equal(passwordMatches("a private phrase",hash),true)
  assert.equal(passwordMatches("wrong",hash),false)
  assert.notEqual(accessToken("one",hash,123),accessToken("two",hash,123))
  assert.notEqual(accessToken("one",hash,123),accessToken("one",hash,124))
})
test("malformed AI output is rejected", () => {
  const {validWrapContent}=load("lib/validate-ai.ts")
  for (const value of [null,{},[],{intro:{lines:[]}}]) assert.equal(validWrapContent(value),false)
})
