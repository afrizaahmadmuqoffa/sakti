import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateHppPerKg,
  calculateSafeSellPrice,
  convertAreaToSqm,
  evaluateMiddlemanOffer,
  formatDateDmy,
  formatIdr,
  IDR_INPUT_MAX,
  isIdrInputOverflow,
  normalizeIdrInput,
  parseDmyToIso,
  parseIdrInput,
} from './calculations.ts';

test('HPP and safe price calculations match PRD 7.1 and 11.5', () => {
  assert.equal(calculateHppPerKg(4_850_000, 1000), 4850);
  assert.equal(calculateHppPerKg(3_420_000, 450), 7600);
  assert.equal(calculateHppPerKg(0, 2000), 0);
  assert.equal(calculateHppPerKg(1_000_000, 0), null);
  assert.equal(calculateSafeSellPrice(4850, 15), 5578);
});

test('Anti-tengkulak calculator classifies all 4 PRD offer tiers', () => {
  const loss = evaluateMiddlemanOffer({ offer: 4500, hpp: 4850, kg: 1000, market: 6200, marginPercent: 15 });
  assert.equal(loss.kind, 'loss');
  assert.equal(loss.netProfit, -350_000);
  assert.equal(loss.canRecordHarvest, false);

  const thin = evaluateMiddlemanOffer({ offer: 5200, hpp: 4850, kg: 1000, market: 6200, marginPercent: 15 });
  assert.equal(thin.kind, 'thin');
  assert.equal(thin.canRecordHarvest, false);

  const nego = evaluateMiddlemanOffer({ offer: 5579, hpp: 4850, kg: 1000, market: 6500, marginPercent: 15 });
  assert.equal(nego.kind, 'nego');
  assert.equal(nego.canRecordHarvest, true);

  const good = evaluateMiddlemanOffer({ offer: 6000, hpp: 4850, kg: 1000, market: 6200, marginPercent: 15 });
  assert.equal(good.kind, 'good');
  assert.equal(good.revenue, 6_000_000);
  assert.equal(good.netProfit, 1_150_000);
  assert.equal(good.canRecordHarvest, true);
});

test('Area conversions, Rupiah formatting, and DMY dates', () => {
  assert.equal(convertAreaToSqm(0.5, 'ha'), 5000);
  assert.equal(convertAreaToSqm(2, 'rante'), 800);
  assert.equal(convertAreaToSqm(2500, 'sqm'), 2500);
  assert.equal(formatIdr(1_150_000, { signed: true }), '+Rp 1.150.000');
  assert.equal(formatIdr(-350_000, { signed: true }), '-Rp 350.000');
  assert.equal(formatDateDmy('2026-12-16'), '16-12-2026');
  assert.equal(formatDateDmy('Sawah Barat, Tanam 2026-10-01'), 'Sawah Barat, Tanam 01-10-2026');
  assert.equal(parseDmyToIso('31-12-2026'), '2026-12-31');
  assert.equal(parseDmyToIso('31-02-2026'), null);
});

test('IDR input normalization only keeps digits and formats thousands', () => {
  assert.equal(normalizeIdrInput('15000'), '15.000');
  assert.equal(normalizeIdrInput('0015000'), '15.000');
  assert.equal(normalizeIdrInput('Rp 15.000'), '15.000');
  assert.equal(normalizeIdrInput('abc'), '');
  assert.equal(normalizeIdrInput('0'), '0');
  assert.equal(parseIdrInput('15.000'), 15000);
  assert.equal(isIdrInputOverflow('10.000.000.000'), false);
  assert.equal(isIdrInputOverflow('10.000.000.001'), true);
  assert.equal(isIdrInputOverflow('00010.000.000.000'), false);
  assert.equal(parseIdrInput(normalizeIdrInput('10.000.000.000')), IDR_INPUT_MAX);
});
