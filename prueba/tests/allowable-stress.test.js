const assert=require('node:assert/strict');
const fs=require('fs');const vm=require('vm');const path=require('path');
const {loadDomainContext}=require('./helpers/renderer-source');
const context=loadDomainContext();
const get=context.allowableStressByMaterial;
for(const material of ['A-106 Gr. B and A-234 Gr. WPB','ASTM A106 Gr B','A-234 Gr. WPB','a 106 gr b / a 234 gr wpb'])assert.equal(get(material),20000,material);
for(const material of ['A-105','ASTM A-105','A105'])assert.equal(get(material),23300,material);
for(const material of ['Otro material','','A-105 y A-106 Gr. B'])assert.equal(get(material),null,material);
console.log('OK: S por elemento según material, sin S global.');
