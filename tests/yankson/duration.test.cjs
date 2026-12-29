const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../static/js/yankson/engine.js');

for (const voice of [true,false]) for (const seconds of [1,2,61,300,1800]) {
  test((voice?'Voice':'Long contact')+' · '+seconds+' s, JSON replay and coast',()=>{
    const engine=E.createEngine(E.defaults,seconds);
    const replay=E.createEngine(E.defaults,seconds);
    let first,previous;
    for(let i=0;i<seconds*100+1100;i++){
      const u=E.defaultInput();
      if(i>=50 && i<(voice?90:220))u[0]=1;
      if(i===50)u[1]=1;
      if(voice&&i===120){u[2]=1;u[3]=1.2;u[4]=1;}
      if(i===seconds*100+400)u[0]=u[1]=1;
      const row=engine.step(u);
      const saved=JSON.parse(JSON.stringify({input:[row[0],...u],row}));
      assert.equal(replay.time,saved.input[0]);
      assert.deepEqual(replay.step(saved.input.slice(1)),saved.row);
      if(row[1]===3 && first===undefined){
        first=i;
        assert.equal(i,voice?289:369);
        assert.throws(()=>engine.setDuration(20));
      }
      if(i===first+seconds*100){
        assert.equal(previous[7],1);
        assert.equal(row[6],40);
        assert.ok(row[8]>0);
      }
      if(i>=first+seconds*100)assert.equal(row[7]+row[3]+row[2],0);
      previous=row;
    }
    assert.ok(first);
    assert.equal(previous[8],0);
  });
}
test('Duration validation, failed match and earlier emergency stop',()=>{
  for(const v of [0,1.2,1801])assert.throws(()=>E.createEngine(E.defaults,v));
  for(const match of [-1,1]){
    const engine=E.createEngine(E.defaults,2);
    for(let i=0;i<700;i++){
      const u=E.defaultInput();
      if(i>=50&&i<220)u[0]=1;
      if(i===50)u[1]=match;
      if(i===401)u[5]=1;
      const row=engine.step(u);
      if(match<0)assert.equal(engine.remaining,null);
      if(i>=401)assert.equal(row[6],20);
    }
  }
});
