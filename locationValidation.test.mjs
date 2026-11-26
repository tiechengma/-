import test from 'node:test';
import assert from 'node:assert/strict';
import { validLocation, uniqueAddressMatch, normalizedAddress, rankAddressMatches } from './src/lib/locationValidation.ts';
const candidate = { lat: 37.786, lng: -122.407, address: '170 O Farrell Street, San Francisco', house:'170',street:"O'Farrell Street",city:'San Francisco',postcode:'94102' };
test('candidate ranking prefers matching house, street and locality over provider order', () => {
  const wrong={...candidate,house:'171',city:'Boston',postcode:'02101',address:'171 OFarrell St Boston'};
  assert.equal(rankAddressMatches('170 OFarrell St San Francisco 94102',[wrong,candidate])[0],candidate);
});
test('candidate ranking drops invalid coordinates and duplicates, caps results at five', () => {
  const input=[candidate,candidate,{...candidate,lat:NaN},...Array.from({length:8},(_,i)=>({...candidate,lat:30+i,address:'Place '+i}))];
  const ranked=rankAddressMatches('170 OFarrell St',input);
  assert.equal(ranked.length,5);
  assert.equal(ranked.filter(p=>p===candidate).length,1);
  assert.ok(ranked.every(validLocation));
});
test('map rejects missing, nonfinite, or out of range coordinates; zero is valid', () => {
  for(const value of [undefined, {}, {lat:NaN,lng:0,address:''}, {lat:91,lng:0,address:''}, {lat:0,lng:181,address:''}]) assert.equal(validLocation(value),false);
  assert.equal(validLocation({lat:0,lng:0,address:''}),true);
});
test('matching requires exact street and house plus city or postal code', () => {
  const result = uniqueAddressMatch('170 OFarrell Street, San Francisco, CA 94102',[candidate]);
  assert.equal(result.lat,candidate.lat);
  assert.equal(uniqueAddressMatch('170 OFarrell St, 94102',[candidate]).lng,candidate.lng);
  for(const address of ['170 OFarrell Street','171 OFarrell Street, San Francisco','170 Other Street, San Francisco','170 OFarrell Street, Boston']) assert.equal(uniqueAddressMatch(address,[candidate]),undefined);
});
test('ambiguous geocoding does not silently pick the first result', () => {
  assert.equal(uniqueAddressMatch('170 OFarrell St, San Francisco',[candidate,{...candidate,lat:37.8}]),undefined);
  assert.ok(uniqueAddressMatch('170 OFarrell St, San Francisco',[candidate,{...candidate}]));
});
test('same address formatting preserves its identity when scanned again', () => {
  assert.equal(normalizedAddress(" 170 O'Farrell Street, San Francisco "),normalizedAddress('170 OFarrell St San Francisco'));
});
test('tenants at the same street address share a building pin without changing merchant text', () => {
  const address='170 OFarrell Street, San Francisco, CA 94102';
  const result=uniqueAddressMatch(address,[candidate,{...candidate,lat:candidate.lat+0.00015,address:'Other tenant'}]);
  assert.ok(result);
  assert.equal(result.address,address);
  assert.ok(result.lat > candidate.lat);
});
