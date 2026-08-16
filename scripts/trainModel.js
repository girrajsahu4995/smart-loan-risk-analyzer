/**
 * Train a Decision Tree classifier on synthetic loan data and export model.json.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { DecisionTreeClassifier } from 'ml-cart';
import {
  FEATURE_NAMES,
  LabelEncoder,
  extractFeatureImportance,
  MODEL_PATH,
} from '../lib/mlEngine.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_PATH = join(__dirname, '..', 'data', 'loan_applicants.json');

function loadDataset() {
  if (!existsSync(DATA_PATH)) {
    throw new Error('Dataset not found. Run `npm run generate-data` first.');
  }
  return JSON.parse(readFileSync(DATA_PATH, 'utf-8'));
}

function trainTestSplit(records, testRatio = 0.2, seed = 42) {
  const shuffled = [...records];
  let s = seed;
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const splitIndex = Math.floor(shuffled.length * (1 - testRatio));
  return {
    train: shuffled.slice(0, splitIndex),
    test: shuffled.slice(splitIndex),
  };
}

function vectorize(records) {
  const X = records.map((r) => FEATURE_NAMES.map((f) => r[f]));
  const y = records.map((r) => r.riskStatus);
  return { X, y };
}

function accuracy(yTrue, yPred) {
  let correct = 0;
  for (let i = 0; i < yTrue.length; i += 1) {
    if (yTrue[i] === yPred[i]) correct += 1;
  }
  return correct / yTrue.length;
}

function main() {
  const records = loadDataset();
  const { train, test } = trainTestSplit(records);

  const trainVectors = vectorize(train);
  const testVectors = vectorize(test);

  const labelEncoder = new LabelEncoder();
  labelEncoder.fit(trainVectors.y);

  const yTrain = labelEncoder.transform(trainVectors.y);
  const yTest = labelEncoder.transform(testVectors.y);

  const tree = new DecisionTreeClassifier({
    maxDepth: 12,
    minNumSamples: 8,
  });

  tree.train(trainVectors.X, yTrain);

  const trainPred = labelEncoder.inverseTransform(tree.predict(trainVectors.X));
  const testPred = labelEncoder.inverseTransform(tree.predict(testVectors.X));

  const trainAcc = accuracy(trainVectors.y, trainPred);
  const testAcc = accuracy(testVectors.y, testPred);

  const featureImportance = extractFeatureImportance(tree, FEATURE_NAMES.length);

  const payload = {
    tree: tree.toJSON(),
    labelEncoder: labelEncoder.toJSON(),
    featureNames: FEATURE_NAMES,
    featureImportance,
    metadata: {
      version: '1.0.0',
      trainedAt: new Date().toISOString(),
      trainSize: train.length,
      testSize: test.length,
      trainAccuracy: Math.round(trainAcc * 1000) / 1000,
      testAccuracy: Math.round(testAcc * 1000) / 1000,
      algorithm: 'DecisionTreeClassifier (ml-cart)',
    },
  };

  const dataDir = dirname(MODEL_PATH);
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  writeFileSync(MODEL_PATH, JSON.stringify(payload, null, 2));

  console.log('Model trained and saved to', MODEL_PATH);
  console.log(`  Train accuracy: ${(trainAcc * 100).toFixed(1)}% (${train.length} samples)`);
  console.log(`  Test accuracy:  ${(testAcc * 100).toFixed(1)}% (${test.length} samples)`);
  console.log('  Feature importance:', FEATURE_NAMES.map((n, i) => `${n}: ${featureImportance[i]}`).join(', '));
}

main();
