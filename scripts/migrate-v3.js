#!/usr/bin/env node
/**
 * migrate-v3.js
 * Reads V3 question data, re-labels difficulty using
 * module_baseline + type_adjustment, outputs V4 JSON.
 */
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const V3_DATA = join(__dirname, '../../toeic-v3/data');
const V4_DATA = join(__dirname, '../public/data');

mkdirSync(V4_DATA, { recursive: true });

// ─── Difficulty Formula Constants ───────────────────────────

const MODULE_BASELINE = {
  '词性问题1基础篇': 3.0,
  '词性问题2 应用篇': 5.0,
  '词性问题3发展篇': 6.5,
  '代词问题': 4.5,
  '介词问题': 4.0,
  '介词/连词问题': 5.0,
  '动词问题': 5.5,
  '关系词问题': 7.0,
  '固定搭配/词汇/数量/比较问题': 7.5,
};
const DEFAULT_BASELINE = 5.0;

// 50+ fine-grained types → 6 canonical categories
const TYPE_WORDFORM = new Set([
  '词性', '词性/动词形式', '分词词形', '动词词形', '副词词形',
  '形容词词形', '名词词形', '动名词词形', '形容词词形及同级比较结构',
  '名词词形及易混淆词汇', '复合名词',
  '词性问题1基础篇', '词性问题2 应用篇', '词性问题3发展篇',
]);
const TYPE_PREP_CONJ = new Set([
  '介词', '连词', '连词/介词', '连词/搭配', '分词介词',
  '介词/连词问题', '介词问题', '副词短语',
]);
const TYPE_PRONOUN = new Set([
  '代词', '代词/限定词', '代词/关系词', '反身代词', '限定词',
  '代词 that', '代词问题',
]);
const TYPE_VERB = new Set([
  '动词词形及时态', '动词的词形及时态', '动词时态', '不定式',
  '过去分词', '目的状语', '动名词词汇', '动词问题',
  '状语从句动词词形及时态',
]);
const TYPE_CLAUSE = new Set([
  '状语从句连接词', '条件状语从句连接词', '名词性从句连接词',
  '定语从句连接词', '关系代词', '关系词问题',
  '关系形容词以及名词性从句连接词', '状语从句连接词及关系副词',
  '非限制性定语从句',
]);
const TYPE_VOCAB = new Set([
  '词汇', '语法词汇', '语法真题', '副词词汇', '形容词词汇',
  '名词词汇', '动词词汇', '分词词汇', '动名词词形', '副词',
  '形容词', '词汇/副词', '名词词汇及易混淆词汇',
  '词组/短语动词', '固定搭配/词汇/数量/比较问题',
]);

function getTypeAdjustment(type) {
  if (TYPE_WORDFORM.has(type)) return -1.0;
  if (TYPE_PREP_CONJ.has(type)) return -0.5;
  if (TYPE_PRONOUN.has(type))   return  0.0;
  if (TYPE_VERB.has(type))      return +0.5;
  if (TYPE_CLAUSE.has(type))    return +1.0;
  if (TYPE_VOCAB.has(type))     return +1.5;
  return 0.0; // unclassified
}

function getCanonicalType(type) {
  if (TYPE_WORDFORM.has(type)) return '词性/词形';
  if (TYPE_PREP_CONJ.has(type)) return '介词/连词';
  if (TYPE_PRONOUN.has(type))   return '代词/限定词';
  if (TYPE_VERB.has(type))      return '动词/时态';
  if (TYPE_CLAUSE.has(type))    return '从句/关系词';
  if (TYPE_VOCAB.has(type))     return '词汇/搭配';
  return '其他';
}

function answerToIndex(ans) {
  if (typeof ans === 'number') return ans;
  const map = { A: 0, B: 1, C: 2, D: 3 };
  return map[String(ans).toUpperCase()] ?? 0;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function computeDifficulty(module, type) {
  const base = MODULE_BASELINE[module] ?? DEFAULT_BASELINE;
  const adj = getTypeAdjustment(type);
  return clamp(Math.round((base + adj) * 10) / 10, 1.0, 10.0);
}

// ─── Migrate Grammar Pool ───────────────────────────────────

console.log('=== Migrating grammar-pool.json ===');
const grammarPool = JSON.parse(readFileSync(join(V3_DATA, 'grammar-pool.json'), 'utf8'));
const questions = grammarPool.questions.map(q => {
  const diff = computeDifficulty(q.module, q.type);
  return {
    id: q.id,
    question: q.question,
    options: q.options,
    answer: answerToIndex(q.answer),
    type: getCanonicalType(q.type),
    typeOriginal: q.type,
    difficulty: diff,
    module: q.module,
    source: q.source,
    explanation: q.explanation || '',
    translation: q.translation || '',
    vocabulary: q.vocabulary || [],
    part: 5, // all grammar questions are Part 5
  };
});

// Print difficulty distribution
const diffDist = {};
for (const q of questions) {
  const d = q.difficulty;
  diffDist[d] = (diffDist[d] || 0) + 1;
}
console.log(`  Total: ${questions.length} questions`);
console.log('  Difficulty distribution:');
for (const [d, n] of Object.entries(diffDist).sort((a, b) => a[0] - b[0])) {
  const bar = '#'.repeat(Math.round(n / 5));
  console.log(`    ${d.padStart(5)}: ${String(n).padStart(4)} ${bar}`);
}

// Print canonical type distribution
const typeDist = {};
for (const q of questions) {
  typeDist[q.type] = (typeDist[q.type] || 0) + 1;
}
console.log('  Type distribution:');
for (const [t, n] of Object.entries(typeDist).sort((a, b) => b[1] - a[1])) {
  console.log(`    ${t.padEnd(12)}: ${n}`);
}

writeFileSync(
  join(V4_DATA, 'grammar-pool.json'),
  JSON.stringify(questions, null, 2),
  'utf8'
);
console.log(`  Written to public/data/grammar-pool.json\n`);

// ─── Migrate Listening (flatten hierarchy) ──────────────────

console.log('=== Migrating listening data ===');
let listeningData;
try {
  listeningData = JSON.parse(readFileSync(join(V3_DATA, 'listening/data.json'), 'utf8'));
} catch { listeningData = null; }

let timestampData;
try {
  timestampData = JSON.parse(readFileSync(join(V3_DATA, 'listening/timestamps.json'), 'utf8'));
} catch { timestampData = null; }

const PART_BASELINE = { 1: 2.5, 2: 4.0, 3: 6.0, 4: 6.5 };
const listeningQuestions = [];

if (listeningData?.tests) {
  for (const [testId, test] of Object.entries(listeningData.tests)) {
    for (const [partId, part] of Object.entries(test.parts || {})) {
      const partNum = parseInt(partId);
      const answers = part.answers || [];
      const qNums = part.questions || [];
      const qData = part.questionData || {};

      for (let i = 0; i < qNums.length; i++) {
        const qNum = qNums[i];
        const qd = qData[String(qNum)] || {};
        listeningQuestions.push({
          id: `lq:${testId}:${partNum}:${qNum}`,
          text: qd.text || '',
          textCn: qd.text_cn || '',
          options: qd.options || [],
          optionsCn: qd.options_cn || [],
          answer: answerToIndex(answers[i]),
          explanation: qd.explanation || '',
          part: partNum,
          test: testId,
          audioFile: test.audioFile || '',
          difficulty: PART_BASELINE[partNum] || 5.0,
        });
      }
    }
  }
}

console.log(`  Total: ${listeningQuestions.length} listening questions`);
writeFileSync(
  join(V4_DATA, 'listening-pool.json'),
  JSON.stringify(listeningQuestions, null, 2),
  'utf8'
);
console.log(`  Written to public/data/listening-pool.json\n`);

// ─── Copy anchor.json ───────────────────────────────────────

console.log('=== Copying anchor.json ===');
copyFileSync(join(V3_DATA, 'anchor.json'), join(V4_DATA, 'anchor.json'));
console.log('  Done.\n');

console.log('=== Migration complete ===');
console.log(`  Grammar:   ${questions.length} questions (difficulty 1.0-10.0)`);
console.log(`  Listening:  ${listeningQuestions.length} questions`);
console.log(`  Anchor:     copied`);
