const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)src="([^"]+)"/g)]
  .filter(match => !/\btype="module"/.test(match[1]))
  .map(match => fs.readFileSync(path.join(base, match[2]), 'utf8'));
if (scripts.length !== 3) throw new Error('Expected three classic application scripts');
if (!html.includes('three@0.187.0') || !html.includes('type="module" src="js/world-3d.mjs"')) {
  throw new Error('Pinned Three.js import map or 3D module entrypoint missing');
}
const store = { kronikiPolkiSave: JSON.stringify({ name: 'Tester', xp: 450, coins: 42, completed: [0] }) };
const root = { innerHTML: '', addEventListener() {} };
const tabs = { addEventListener() {} };
const tab = { dataset: { screen: 'home' }, classList: { toggle() {} } };
const feedback = { textContent: '', style: {}, after(node) { this.next = node; } };
const buttons = Array.from({ length: 4 }, () => ({ disabled: false, classList: { add() {} } }));
const context = {
  console, Math, Date, JSON, window: null, setTimeout: () => 0, clearTimeout: () => {},
  localStorage: { getItem: key => store[key] ?? null, setItem: (key, value) => { store[key] = value; } },
  document: {
    getElementById: id => id === 'app' ? root : id === 'tabs' ? tabs : id === 'feedback' ? feedback : ({ value: '' }),
    querySelectorAll: selector => selector === '[data-screen]' ? [tab] : selector === '.answer' ? buttons : [],
    createElement: () => ({ className: '', textContent: '', remove() {} }), body: { appendChild() {} }
  },
  navigator: {}, location: { protocol: 'file:' }, addEventListener() {}, confirm: () => true
};
context.window = context;
vm.createContext(context);
for (const script of scripts) vm.runInContext(script, context);
if (!root.innerHTML.includes('KRONIKI PÓŁKI')) throw new Error('Initial screen did not render');
if (!vm.runInContext("profile.name==='Tester' && profile.coins===42 && profile.xp===450", context)) throw new Error('Legacy profile migration failed');
vm.runInContext("if(GAMES.length!==12||REALMS.length!==6)throw Error('World catalog count mismatch'); if(REALMS.some(r=>r.games.some(id=>!GAMES.some(g=>g.id===id))))throw Error('Broken portal reference'); startGame('fauna',0); answer(0); if(!activeGame.answered)throw Error('Mini-game answer flow failed'); finishMiniGame(100); if(!profile.completed.includes(0))throw Error('Campaign reward failed');", context);
vm.runInContext("tournament={players:[{name:'Ada',score:0},{name:'Olek',score:0}],round:0}; leagueTurn(); if(activeGame.player!=='Ada')throw Error('League first player failed'); for(let n=0;n<10;n++){activeGame.answered=false;leagueAnswer(1)} if(screen!=='leagueResult')throw Error('Two-player league flow failed'); tournament={players:Array.from({length:6},(_,i)=>({name:'P'+i,score:0})),round:0}; leagueTurn(); for(let n=0;n<30;n++){activeGame.answered=false;leagueAnswer(1)} if(screen!=='leagueResult')throw Error('Six-player league flow failed');", context);
vm.runInContext("go('online'); if(!document.getElementById('app').innerHTML.includes('Świat Online'))throw Error('Online screen did not render');", context);
vm.runInContext("go('world'); if(!document.getElementById('app').innerHTML.includes('world3dCanvas'))throw Error('3D world mount did not render'); if(KronikiWorldAPI.listRealms().length!==6)throw Error('World API does not expose six realms'); if(!document.getElementById('app').innerHTML.includes('world2dFallback'))throw Error('2D fallback missing'); if(KronikiWorldAPI.artifactCount()!==0)throw Error('New profile should start without artifacts'); const coinsBefore=profile.coins,xpBefore=profile.xp; if(!KronikiWorldAPI.collectArtifact('memory-nexus'))throw Error('Artifact collection failed'); if(KronikiWorldAPI.collectArtifact('memory-nexus'))throw Error('Duplicate artifact reward was granted'); if(profile.coins!==coinsBefore+10||profile.xp!==xpBefore+15||KronikiWorldAPI.artifactCount()!==1)throw Error('Artifact rewards or persistence mismatch');", context);
console.log('PASS: boot, legacy-save migration, 12 challenges, 6 regions, campaign, local leagues, online screen and 3D world shell');