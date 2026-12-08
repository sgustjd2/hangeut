#!/usr/bin/env node
/* 근거 대조 게이트 실행 예제 — 후보 하나(JSON)와 출처 본문(텍스트 파일들)을 넣으면 게시 가능 여부를 판정한다.
   사용: node gate/check.mjs gate/examples/candidate-bad.json gate/examples/source.txt
   LLM 없이 문자열 대조만 한다(같은 입력이면 늘 같은 결과). 막으면 exit code 1. */
import { readFile } from 'node:fs/promises';
import { groundingCheck } from './grounding.mjs';

const [candFile, ...srcFiles] = process.argv.slice(2);
if (!candFile || !srcFiles.length) {
  console.error('사용: node gate/check.mjs <후보.json> <출처본문.txt> [출처본문2.txt ...]');
  process.exit(2);
}
const cand = JSON.parse(await readFile(candFile, 'utf8'));
const bodies = await Promise.all(srcFiles.map((f) => readFile(f, 'utf8')));
const names = (cand.src || []).map((s) => (Array.isArray(s) ? s[0] : s.name || ''));
const r = groundingCheck(cand, names, bodies);
console.log(r.pass ? '✅ 게시 가능' : '⛔ 보류');
for (const b of r.block) console.log('  막음:', b);
for (const w of r.warn) console.log('  경고:', w);
process.exit(r.pass ? 0 : 1);
