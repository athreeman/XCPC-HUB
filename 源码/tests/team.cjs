const { test } = require("node:test");
const assert = require("node:assert/strict");
const { create } = require("../src/team.cjs");

function fixture() {
  const db = new Map();
  const s = { read: k => db.get(k), save: (k,v) => db.set(k,v) };
  const api = create({ s, confirmAction: () => true, log: { add() {} } }).methods;
  api.teamChange("add", "", {name:"Example", CF:"Example_CF"});
  api.teamChange("create", "", "Group");
  const {members, teams} = api.teamList();
  const id = teams[0].id, member = members[0].id;
  api.teamChange("join", id, member);
  return {api, id, member, s};
}

test("archiving clears selection and preserves membership", () => {
  const {api,id,member} = fixture();
  api.teamRemember(id);
  assert.equal(api.teamList().last,id);
  api.teamChange("archive",id);
  assert.equal(api.teamList().last,"");
  assert.throws(() => api.teamSync(id,[member],""));
  api.teamChange("archive",id);
  assert.equal(api.teamList().teams[0].links[0].id,member);
  assert.throws(() => api.teamSync(id,[],""));
  assert.throws(() => api.teamSync("",["unknown"],""));
  api.teamChange("leave",id,member);
  assert.throws(() => api.teamSync(id,[member],""));
});

test("ledger paginates by submission and uses historical first AC", async () => {
  const {api,id,s} = fixture();
  const index = Array.from({length:51},(_,i) => [51-i,51-i,"P","AC"]);
  s.save("team:data:CF:example_cf",{full:{index,topics:[{problem:"P",first:1}]}});
  const page = n => api.teamLedger(id,"","CF",0,60,"ac",n);
  const first = await page(0), second = await page(1);
  assert.equal(first.total,51);
  assert.equal(first.rows.length,50);
  assert.equal(first.rows.some(r => r.first),false);
  assert.equal(second.rows[0].first,true);
  api.teamChange("delete",id);
  assert.equal(api.teamList().members.length,1);
  assert.ok(s.read("team:data:CF:example_cf"));
});
