const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('../assets/treino-session.js');
require('../assets/treino-progress.js');
const {aggregate, render} = globalThis.TrainingProgress;

test('muscle charts total volume and count distinct exercises per training date', ()=>{
  const {muscleGroup,aggregateMuscles}=globalThis.TrainingProgress;
  assert.equal(muscleGroup('Supino fechado Smith'),'Tríceps');
  assert.equal(muscleGroup('Voador inverso'),'Ombros');
  assert.equal(muscleGroup('Cadeira flexora'),'Posteriores de coxa');
  const entry={date:'04/10/2026',unit:'kg',exerciseName:'Supino reto',exerciseId:'seg:0',stages:[{sets:2,reps:10,weight:50}]};
  const records=[entry,{...entry},{...entry,date:'03/10/2026'},
    {...entry,exerciseName:'Remada',exerciseId:'seg:1'},
    {...entry,unit:'min'}, {...entry,stages:null}];
  assert.deepEqual(aggregateMuscles(records,['04/10/2026']),[
    {name:'Peito',volume:2000,count:1},{name:'Costas',volume:1000,count:1}
  ]);
  assert.equal(aggregateMuscles(records,['03/10/2026','04/10/2026'])[0].count,2);
});

test('groups dates chronologically and calculates total load divided by repetitions', ()=>{
  const days = aggregate([
    {date:'01/10/2026', stages:[{sets:1, weight:100, reps:9}], unit:'kg'},
    {date:'30/09/2026', stages:[{sets:2, weight:40, reps:4}], unit:'kg'},
    {date:'30/09/2026', stages:[{sets:1, weight:80, reps:8}], unit:'kg'},
    {date:'30/09/2026', weight:30, dor:5, unit:'kg'},
    {date:'30/09/2026', weight:20, reps:5, unit:'min'}
  ]);
  assert.deepEqual(days.map(d=>d.date), ['30/09/2026','01/10/2026']);
  assert.equal(days[0].weight, 960);
  assert.equal(days[0].sets, 3);
  assert.equal(days[0].incomplete, 1);
  assert.equal(days[0].reps, 16);
  assert.equal(days[0].loadPerRep, 60);
});

test('Friday muscle groups include saved lifts without volume details', ()=>{
  const date = '11/12/2026';
  const entry = {date, unit:'kg', weight:20};
  const records = [
    {...entry, exerciseName:'Rosca direta barra W', stages:[{sets:2,reps:10,weight:20}]},
    {...entry, exerciseName:'Puxada neutra'},
    {...entry, exerciseName:'Remada articulada'},
    {...entry, exerciseName:'Elevação lateral sentado'},
    {...entry, exerciseName:'Crucifixo inverso máquina'},
    {...entry, exerciseName:'Esteira', unit:'min'}
  ];
  assert.deepEqual(globalThis.TrainingProgress.aggregateMuscles(records, [date]), [
    {name:'Bíceps', volume:400, count:1},
    {name:'Costas', volume:0, count:2},
    {name:'Ombros', volume:0, count:2}
  ]);
});

test('missing reps remain unknown and invalid data is ignored', ()=>{
  const days = aggregate([
    {date:'30/09/2026', weight:40, reps:null, unit:'kg'},
    {date:'31/02/2026', weight:40, reps:5, unit:'kg'},
    {date:'30/09/2026', weight:-40, reps:5, unit:'kg'},
    null
  ]);
  assert.equal(days.length, 1);
  assert.equal(days[0].reps, null);
  assert.equal(days[0].loadPerRep, null);
});

test('renders empty state and three bar panels with one bar per day', ()=>{
  class Element {
    constructor(){ this.children=[]; this.style={}; }
    append(...items){ this.children.push(...items); }
    appendChild(item){ this.append(item); }
    replaceChildren(){ this.children=[]; }
    setAttribute(){}
  }
  globalThis.document = {createElement:()=>new Element()};
  const container = new Element();
  render(container, []);
  assert.equal(container.children[0].className, 'progress-empty');
  render(container, [
    {date:'30/09/2026', stages:[{sets:2, weight:40, reps:4}], unit:'kg'},
    {date:'01/10/2026', stages:[{sets:1, weight:80, reps:8}], unit:'kg'}
  ]);
  const panels = container.children[0].children;
  assert.equal(panels.length, 3);
  for(const panel of panels) assert.equal(panel.children[1].children[0].children.length, 2);
  delete globalThis.document;
});

for(const file of ['hipertrofia-avancado.html','metodo-usa2x.html','hipertrofia-5-dias.html']){
  test(`${file}: persistent history, cardio exclusion and exercise deletion`, async ()=>{
    const html = fs.readFileSync(path.join(__dirname,'../treinos',file),'utf8');
    for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
    const data = new Map();
    let chartRecords;
    const context = {
      LS_PREFIX:'test:',
      deleteHistoryDate:()=>{},
      DAYS:{seg:{exercises:[{tier:'composto'}, {tier:'cardio'}]}},
      localStorage:{get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)},
      lsGet:k=>data.get('test:'+k),
      lsSet:(k,v)=>{data.set('test:'+k,v);return true;},
      document:{getElementById:()=>({})},
      TrainingProgress:{render:(_,records)=>{chartRecords=records;}},
      console
    };
    vm.createContext(context);
    for(const name of ['histKey','customKey','addedKey','loadHist','pushHist','renderProgress']){
      const match = html.match(new RegExp(`(?:async )?function ${name}\\([^]*?\\n\\}`));
      // The key helpers are single-line functions.
      const source = name.endsWith('Key') ? html.match(new RegExp(`function ${name}[^\\n]+`))[0] : match[0];
      vm.runInContext(source,context);
    }
    for(let i=1;i<=9;i++) await context.pushHist('seg','0',{date:`0${i}/09/2026`,weight:40,stages:[{sets:2,weight:40,reps:6}]});
    assert.equal((await context.loadHist('seg','0')).length,9);
    await context.pushHist('seg','1',{date:'09/09/2026',weight:30,reps:4});
    context.renderProgress();
    assert.equal(aggregate(chartRecords).length,9);
    assert.equal(aggregate(chartRecords)[8].weight,480);
    context.lsSet('hist:seg:0','[]');
    context.renderProgress();
    assert.equal(aggregate(chartRecords).length,0);
    assert.equal((await context.loadHist('seg','1')).length,1);
  });
}
