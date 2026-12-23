import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { openSync, closeSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

test('dependency preflight reports Python packages and Windows OCR capability', async () => {
  const python = process.env.DSH_STUDY_PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
  const scratch = await mkdtemp(join(tmpdir(), 'dsh-dep-test-'))
  const stdoutPath = join(scratch, 'stdout.txt')
  const stderrPath = join(scratch, 'stderr.txt')
  const outFd = openSync(stdoutPath, 'w')
  const errFd = openSync(stderrPath, 'w')
  let result
  try {
    result = await new Promise((resolve, reject) => {
      // File-backed stdio works in the Windows restricted job used by DSH tests.
      const child = spawn(python, ['-X', 'utf8', '-B', join(root, 'extract_docs.py'), '--check-deps'], { windowsHide: true, stdio: ['ignore', outFd, errFd] })
      const timer = setTimeout(() => { child.kill(); reject(new Error('dependency preflight timed out')) }, 30_000)
      child.on('error', (err) => { clearTimeout(timer); reject(err) })
      child.on('close', (code) => { clearTimeout(timer); resolve(code) })
    })
    result = { status: result, stdout: await readFile(stdoutPath, 'utf8'), stderr: await readFile(stderrPath, 'utf8') }
  } finally {
    closeSync(outFd)
    closeSync(errFd)
    await rm(scratch, { recursive: true, force: true })
  }
  assert.equal(result.status, 0, result.stderr || result.stdout)
  const parsed = JSON.parse(result.stdout)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.report.packages.length, 3)
  assert.deepEqual(parsed.report.missing, parsed.report.packages.filter((p) => !p.installed).map((p) => p.requirement))
  assert.equal(parsed.report.ready, parsed.report.missing.length === 0)
  assert.equal(typeof parsed.report.installHint, 'string')
  assert.ok(parsed.report.installHint.includes('requirements.txt'))
  assert.equal(typeof parsed.report.ocr.available, 'boolean')
  assert.ok(Array.isArray(parsed.report.ocr.languages))
})
