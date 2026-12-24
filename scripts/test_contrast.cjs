#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const {normalizeHex,contrastRatio,findAccessibleForeground}=require('../contrast.js');
assert.equal(normalizeHex('#abc'),'#AABBCC');
assert.equal(normalizeHex('#F3F7F4'),'#F3F7F4');
assert.equal(normalizeHex('fff'),null);
assert.equal(contrastRatio('#000000','#FFFFFF'),21);
assert.ok(Math.abs(contrastRatio('#767676','#FFFFFF')-4.54)<0.02);
assert.ok(contrastRatio('#777777','#FFFFFF')<4.5);
assert.ok(contrastRatio('#FFFFFF','#000000')>=7);
assert.equal(findAccessibleForeground('#111111','#FFFFFF'),'#111111');
for(const [foreground,background] of [['#78838B','#929BA1'],['#7A8A9A','#FAFAFA'],['#777777','#FFFFFF']]){
  const suggestion=findAccessibleForeground(foreground,background,4.5);
  assert.ok(contrastRatio(suggestion,background)>=4.5,foreground+' should be adjusted to WCAG AA');
}
console.log('Contrast Studio tests passed: HEX validation, WCAG ratio and AA text suggestions.');
