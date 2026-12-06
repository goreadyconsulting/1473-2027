const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createClock,formatTime}=require('../crossing-ui.js');
test('a running countdown uses elapsed time from a monotonic anchor',()=>{
 const c=createClock();c.update({status:'running',remaining_seconds:25200},1000);
 assert.equal(c.seconds(6000),25195);assert.equal(formatTime(c.seconds(6000)),'06:59:55');
});
test('pause and stop freeze the last authoritative remaining time',()=>{
 for(const status of ['paused','stopped','ready','ended']){
  const c=createClock();c.update({status,remaining_seconds:90},3000);
  assert.equal(c.seconds(999999),90,status);
 }
});
test('a new server snapshot reconciles drift and resume does not reset the clock',()=>{
 const c=createClock();c.update({status:'running',remaining_seconds:25000},0);
 c.update({status:'paused',remaining_seconds:24950},60000);assert.equal(c.seconds(70000),24950);
 c.update({status:'running',remaining_seconds:24950},70000);assert.equal(c.seconds(72000),24948);
});
test('offline reload accounts for cache age only while a session is running',()=>{
 const c=createClock();c.update({status:'running',remaining_seconds:600},0,45);
 assert.equal(c.seconds(1000),554);
 c.update({status:'paused',remaining_seconds:600},0,45);assert.equal(c.seconds(1000),600);
});
test('countdown is clamped at zero and formats hours without truncation',()=>{
 const c=createClock();c.update({status:'running',remaining_seconds:1},0);
 assert.equal(c.seconds(3000),0);assert.equal(formatTime(-5),'00:00:00');assert.equal(formatTime(25200),'07:00:00');
});
