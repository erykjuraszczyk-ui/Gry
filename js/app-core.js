'use strict';
const GAMES=[
{id:'fauna',name:'Atlas Fauny',icon:'🐾',source:'Fauna',desc:'Rozpoznawaj zwierzęta i ich środowiska.',task:'Które zwierzę jest torbaczem?',answers:['Koala','Wilk','Żubr','Foka'],correct:0,why:'Koala jest torbaczem.'},
{id:'routes',name:'Szlaki Atlasu',icon:'🚂',source:'Wsiąść do pociągu',desc:'Łącz miasta i planuj trasy.',task:'Masz połączyć A z D. Która trasa wymaga najmniej odcinków?',answers:['A–B–D','A–C–D','A–B–C–D','A–E–F–D'],correct:0,why:'Trasa A–B–D ma dwa odcinki.'},
{id:'reflex',name:'Wielki Dzwonek',icon:'🔔',source:'Halli Galli',desc:'Szukaj właściwej kombinacji.',task:'Ile owoców widzisz łącznie?',answers:['3','4','5','6'],correct:2,why:'Dwie karty mają po dwa owoce, a trzecia jeden: razem pięć.'},
{id:'ubongo',name:'Mistrz Układanki',icon:'🧩',source:'Ubongo',desc:'Wybieraj figury pasujące do wzoru.',task:'Który kształt ma dokładnie cztery równe boki?',answers:['Trójkąt','Kwadrat','Pięciokąt','Koło'],correct:1,why:'Kwadrat ma cztery równe boki.'},
{id:'domino',name:'Kamienne Łącza',icon:'⚫',source:'Domino',desc:'Dopasowuj wartości na końcach.',task:'Na końcu łańcucha jest 4. Który kamień pasuje?',answers:['2|3','4|1','1|2','5|6'],correct:1,why:'Kamień 4|1 ma pasujący koniec 4.'},
{id:'cards',name:'Kolorowy Pojedynek',icon:'🃏',source:'UNO',desc:'Dopasowuj kolor lub wartość karty.',task:'Na stole leży czerwone 7. Którą kartę możesz położyć?',answers:['Niebieskie 2','Czerwone 3','Zielone 7','Żółte 1'],correct:1,why:'Karta ma ten sam kolor.'},
{id:'words',name:'Kuźnia Słów',icon:'🔤',source:'Scriba',desc:'Znajduj słowa z rozsypanych liter.',task:'Ułóż słowo z liter: K O T.',answers:['TOK','KOT','OKT','T KO'],correct:1,why:'Z liter powstaje słowo KOT.'},
{id:'economy',name:'Miasteczko Możliwości',icon:'🏦',source:'Monopoly / Eurobusiness',desc:'Podejmuj decyzje ekonomiczne.',task:'Masz 20 monet. Działka kosztuje 12. Ile zostanie po zakupie?',answers:['6','7','8','9'],correct:2,why:'20 − 12 = 8 monet.'},
{id:'harvest',name:'Zielone Żniwa',icon:'🌱',source:'Gra o plon',desc:'Planuj siew, podlewanie i zbiory.',task:'Co jest niezbędne roślinie do wzrostu?',answers:['Woda i światło','Tylko piasek','Metal','Ciemność'],correct:0,why:'Rośliny potrzebują m.in. wody i światła.'},
{id:'pytaki',name:'Rozmowy przy Półce',icon:'💬',source:'Pytaki',desc:'Odpowiadaj na pytania i poznawaj perspektywy.',task:'Jaki element najbardziej uatrakcyjnia wspólną grę?',answers:['Współpraca','Brak zasad','Czekanie bez ruchu','Ukrywanie reguł'],correct:0,why:'Współpraca może wzbogacić wspólną rozgrywkę.'},
{id:'puzzle',name:'Przesuwany Obraz',icon:'🖼️',source:'Puzzle',desc:'Rozpoznawaj kolejność i układaj obraz.',task:'Uzupełnij ciąg: 1, 2, 3, __.',answers:['4','5','0','2'],correct:0,why:'Po 3 następuje 4.'},
{id:'tower',name:'Wieża Ciszy',icon:'🪵',source:'Gry zręcznościowe',desc:'Wybieraj bezpieczne ruchy.',task:'Co zwiększa stabilność wieży?',answers:['Równomierne rozłożenie ciężaru','Usunięcie podstawy','Przechylenie','Stawianie wszystkiego z jednej strony'],correct:0,why:'Równomierny rozkład ciężaru pomaga utrzymać stabilność.'}
];
const REALMS=[
{id:'nexus',name:'Biblioteka Centralna',icon:'🏛️',x:50,y:52,unlock:0,lore:'Tu zaczyna się wyprawa. Portal prowadzi do opowieści i wiedzy.',games:['pytaki','fauna']},
{id:'green',name:'Szmaragdowa Dolina',icon:'🌳',x:20,y:70,unlock:1,lore:'Odkrywaj naturę, zwierzęta i zielone żniwa.',games:['fauna','harvest']},
{id:'rail',name:'Kolejowe Rubieże',icon:'🚂',x:80,y:70,unlock:2,lore:'Połącz osady i rozwijaj miasteczka.',games:['routes','economy']},
{id:'shapes',name:'Świątynia Kształtów',icon:'🧩',x:21,y:30,unlock:4,lore:'Logika, słowa i cierpliwe układanki.',games:['ubongo','puzzle','words']},
{id:'arena',name:'Arena Żywiołów',icon:'⚡',x:79,y:30,unlock:6,lore:'Szybkie decyzje i taktyczne pojedynki.',games:['reflex','domino','cards']},
{id:'tower',name:'Wieża Mistrzów',icon:'🏰',x:50,y:12,unlock:9,lore:'Ostatnia próba precyzji i opanowania.',games:['tower','words']}
];
const MISSIONS=['Przebudzenie Atlasu','Zaginiony Most','Dzwon Strażnika','Komnata Kształtów','Kamienne Wrota','Kolorowy Szyfr','Biblioteka Słów','Targowisko','Ogród Północy','Obraz Pamięci','Sala Opowieści','Wieża Finałowa'];
const AVATARS=['🧭','🦊','🐉','🦉','🐻','🦄'];
const DEFAULT={name:'Gracz',avatar:'🧭',xp:0,coins:30,stars:0,completed:[],history:[],players:['Gracz 1','Gracz 2'],leagueScore:[],artifacts:[]};
let profile=load(),screen='home',activeGame=null,tournament=null,toastTimer;
function load(){try{let p=Object.assign({},DEFAULT,JSON.parse(localStorage.getItem('kronikiPolkiSave')||'{}'));p.name=String(p.name||DEFAULT.name).slice(0,24);p.avatar=AVATARS.includes(p.avatar)?p.avatar:DEFAULT.avatar;p.xp=Math.max(0,Number(p.xp)||0);p.coins=Math.max(0,Number(p.coins)||0);p.stars=Math.max(0,Number(p.stars)||0);p.completed=Array.isArray(p.completed)?[...new Set(p.completed.filter(n=>Number.isInteger(n)&&n>=0&&n<12))].sort((a,b)=>a-b):[];p.history=Array.isArray(p.history)?p.history.slice(-20):[];p.players=Array.isArray(p.players)?p.players.map(n=>String(n).slice(0,24)).slice(0,6):[...DEFAULT.players];p.artifacts=Array.isArray(p.artifacts)?[...new Set(p.artifacts.filter(id=>typeof id==='string'&&/^memory-[a-z]+$/.test(id)))].slice(0,6):[];return p}catch(e){return {...DEFAULT}}}
function save(){try{localStorage.setItem('kronikiPolkiSave',JSON.stringify(profile))}catch(e){notify('Nie udało się zapisać danych w tej przeglądarce.')}}
function notify(msg){let n=document.createElement('div');n.className='toast';n.textContent=msg;document.body.appendChild(n);clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.remove(),1800)}
function level(){return 1+Math.floor(profile.xp/300)}
function byId(id){return GAMES.find(g=>g.id===id)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function go(s){screen=s;render()}
function unlocked(r){return profile.completed.length>=r.unlock}
function top(){return '<header class="top"><div class="brand"><div class="mark">'+profile.avatar+'</div><div><h1>KRONIKI PÓŁKI</h1><small class="muted">Świat Gier • poziom '+level()+'</small></div></div><div class="stats"><div class="stat">🪙 '+profile.coins+'</div><div class="stat">⭐ '+profile.stars+'</div><div class="stat">🧩 '+profile.completed.length+'/12</div></div></header>'}
function head(title,sub){return '<div class="head"><div><div class="eyebrow">'+(sub||'WIELKA BIBLIOTEKA')+'</div><h2>'+title+'</h2></div><button class="btn alt" onclick="go(\'home\')">← Start</button></div>'}
function gameCard(g){return '<button class="game" onclick="startGame(\''+g.id+'\')"><span class="emoji">'+g.icon+'</span><span><strong>'+g.name+'</strong><small>'+g.desc+'</small><small class="eyebrow" style="display:block;margin-top:8px">Inspiracja: '+g.source+'</small></span></button>'}
function home(){return '<section class="hero"><div class="eyebrow">Witaj w Wielkiej Bibliotece</div><h2>Każda półka skrywa nową przygodę.</h2><p>Odbuduj Wielki Atlas Rozgrywek. Łącz krainy, rozwiązuj zadania, zdobywaj fragmenty i rozwijaj własną kolekcję.</p><div class="row"><button class="btn" onclick="nextMission()">▶ Kontynuuj kampanię</button><button class="btn alt" onclick="go(\'world\')">🌌 Eksploruj świat</button></div></section><div class="head"><h3>Twoja wyprawa</h3><span class="muted">'+profile.completed.length+'/12 rozdziałów</span></div><section class="panel"><b>Wielki Atlas Rozgrywek</b><div class="bar"><span style="width:'+(profile.completed.length/12*100)+'%"></span></div><p class="note">Poziom '+level()+' • '+profile.xp+' XP • '+(12-profile.completed.length)+' rozdziałów do odkrycia.</p></section><div class="head"><h3>Wybierz przygodę</h3><button class="btn alt" onclick="go(\'games\')">Wszystkie gry →</button></div><div class="grid">'+GAMES.slice(0,3).map(gameCard).join('')+'</div>'}
function world(){
let routes='<i class="route" style="left:25%;top:33%;width:30%;transform:rotate(22deg)"></i><i class="route" style="left:50%;top:54%;width:30%;transform:rotate(-25deg)"></i><i class="route" style="left:25%;top:70%;width:55%;transform:rotate(0deg)"></i><i class="route" style="left:50%;top:15%;width:38%;transform:rotate(90deg)"></i>';
let islands=REALMS.map(r=>'<button class="realm '+(unlocked(r)?'':'locked')+'" style="left:'+r.x+'%;top:'+r.y+'%" '+(unlocked(r)?'':'disabled')+' onclick="openRealm(\''+r.id+'\')"><span class="emoji">'+r.icon+'</span><b>'+r.name+'</b><small>'+(unlocked(r)?'● OTWARTA':'🔒 '+r.unlock+' rozdz.')+'</small></button>').join('');
let portals=REALMS.map(r=>'<button class="world3d-realm-btn '+(unlocked(r)?'':'locked')+'" '+(unlocked(r)?'':'disabled')+' onclick="openRealm(\''+r.id+'\')"><span>'+r.icon+'</span><b>'+r.name+'</b><small>'+(unlocked(r)?'Otwarta kraina':'🔒 Odblokuj: '+r.unlock+' rozdz.')+'</small></button>').join('');
return head('Świat 3D','TRÓJWYMIAROWA EKSPEDYCJA')+
'<section class="panel world3d-panel"><div class="world3d-toolbar"><div><div class="eyebrow">WIELKI ATLAS ROZGRYWEK</div><b>Sześć krain. Jedna wyprawa.</b></div><button class="btn alt" onclick="window.KronikiWorld3D&&window.KronikiWorld3D.resetView()">↺ Reset kamery</button></div>'+
'<div class="world3d-stage"><div id="world3dCanvas" class="world3d-canvas" aria-label="Interaktywna mapa świata 3D"></div><div class="world3d-corner">DRAG • ROTATE<br>PINCH • ZOOM</div></div>'+
'<p class="world3d-status" id="world3dStatus" role="status" aria-live="polite">Ładowanie trójwymiarowej mapy…</p>'+
'<div class="head"><h3>Wybierz krainę</h3><span class="muted">'+profile.completed.length+'/12 rozdziałów</span></div><div class="world3d-realm-grid">'+portals+'</div>'+
'<details class="world2d-fallback" id="world2dFallback" open><summary>Mapa 2D — tryb zgodności i dostępności</summary><div class="world">'+routes+islands+'</div></details>'+
'<div class="realm-detail note">Przeciągnij scenę, aby obracać kamerę. Przybliżaj gestem szczypania lub kółkiem myszy. Wybierz świecący portal albo przycisk krainy. Zablokowane krainy otwierają się po ukończeniu odpowiednich rozdziałów.</div></section>'
}
function openRealm(id){let r=REALMS.find(x=>x.id===id);if(!r||!unlocked(r))return;screen='realm';activeGame={realm:r};render()}
function realm(){let r=activeGame.realm;return head(r.name,r.icon+' KRAINA')+'<section class="panel"><div class="emoji">'+r.icon+'</div><p>'+r.lore+'</p><div class="head"><h3>Portale</h3></div><div class="grid">'+r.games.map(id=>gameCard(byId(id))).join('')+'</div></section>'}
function games(){return head('Galeria minigier','12 AUTORSKICH WYZWAN')+'<div class="grid">'+GAMES.map(gameCard).join('')+'</div>'}
function campaign(){return head('Kampania Atlasu','12 ROZDZIAŁÓW')+'<section class="panel"><p>Każde ukończone wyzwanie przywraca fragment Wielkiego Atlasu.</p><div class="grid">'+MISSIONS.map((m,i)=>{let done=profile.completed.includes(i),lock=i>profile.completed.length;return '<button class="card" '+(lock?'disabled':'')+' onclick="startMission('+i+')"><div class="eyebrow">ROZDZIAŁ '+(i+1)+'</div><h3>'+m+'</h3><p class="note">'+(done?'✓ Ukończono':lock?'🔒 Ukończ poprzedni rozdział':'▶ Rozpocznij')+'</p></button>'}).join('')+'</div></section>'}
function nextMission(){let i=MISSIONS.findIndex((m,n)=>!profile.completed.includes(n));startMission(i<0?0:i)}
function startMission(i){if(i>profile.completed.length){notify('Najpierw ukończ wcześniejszy rozdział.');return}startGame(GAMES[i].id,i)}
function startGame(id,mission){activeGame={id:id,mission:typeof mission==='number'?mission:-1,answered:false};screen='play';render()}
function play(){let g=byId(activeGame.id);return head(g.name,g.icon+' MINIGRA')+'<section class="panel"><div class="row" style="justify-content:space-between"><span class="note">Inspiracja: '+g.source+'</span><span class="stat">Wyzwanie specjalne</span></div><div class="question">'+g.task+'</div><div class="answers">'+g.answers.map((a,i)=>'<button class="answer" onclick="answer('+i+')">'+a+'</button>').join('')+'</div><p class="note" id="feedback" aria-live="polite">Wybierz odpowiedź, aby zdobyć punkty.</p><div class="row"><button class="btn alt" onclick="go(\'games\')">Zakończ</button></div></section>'}
function answer(i){if(activeGame.answered)return;activeGame.answered=true;let g=byId(activeGame.id),ok=i===g.correct,s=ok?100:25;let f=document.getElementById('feedback');f.textContent=(ok?'✓ Dobrze! ':'✗ Jeszcze nie. ')+g.why;f.style.color=ok?'var(--green)':'#ffb1a9';document.querySelectorAll('.answer').forEach((b,n)=>{b.disabled=true;if(n===g.correct)b.classList.add('good');else if(n===i)b.classList.add('bad')});let b=document.createElement('button');b.className='btn';b.textContent='Zakończ wyzwanie';b.onclick=()=>finishMiniGame(s);f.after(b)}
function finishMiniGame(s){profile.xp+=s+10;profile.coins+=Math.max(3,Math.floor(s/10));if(s>=60){profile.stars++;if(activeGame.mission>=0&&!profile.completed.includes(activeGame.mission)){profile.completed.push(activeGame.mission);profile.completed.sort((a,b)=>a-b)}}save();let m=activeGame.mission,id=activeGame.id;activeGame={result:s,mission:m,gameId:id};screen='result';render()}
function result(){return head('Wynik wyprawy','PODSUMOWANIE')+'<section class="panel" style="text-align:center"><div class="emoji">'+(activeGame.result>=60?'🏆':'🧭')+'</div><h2>'+(activeGame.result>=60?'Świetna robota!':'Każda próba uczy.')+'</h2><p>Zdobyte punkty: <b>'+activeGame.result+'</b></p><p class="note">'+(activeGame.result>=60?'Otrzymujesz gwiazdę i postęp w Atlasie.':'Spróbuj ponownie, aby zdobyć więcej punktów.')+'</p><div class="row" style="justify-content:center"><button class="btn" onclick="startGame(\''+activeGame.gameId+'\', '+activeGame.mission+')">Zagraj ponownie</button><button class="btn alt" onclick="go(\'campaign\')">Kampania</button></div></section>'}


if (typeof window !== 'undefined') {
  const worldPositions = {
    nexus: [0, 0],
    green: [-9.5, 6.5],
    rail: [9.5, 6.5],
    shapes: [-9.5, -6.5],
    arena: [9.5, -6.5],
    tower: [0, -12]
  };
  const worldColors = {
    nexus: '#f1c36d',
    green: '#5bd29a',
    rail: '#6cb9ec',
    shapes: '#bb91ed',
    arena: '#ee8d65',
    tower: '#87a8e8'
  };
  window.KronikiWorldAPI = Object.freeze({
    listRealms: () => REALMS.map(realm => {
      const position = worldPositions[realm.id] || [0, 0];
      return {
        id: realm.id,
        name: realm.name,
        icon: realm.icon,
        lore: realm.lore,
        games: [...realm.games],
        unlock: realm.unlock,
        unlocked: unlocked(realm),
        x3d: position[0],
        z3d: position[1],
        color: worldColors[realm.id] || '#f1c36d'
      };
    }),
    isUnlocked: id => {
      const realm = REALMS.find(item => item.id === id);
      return Boolean(realm && unlocked(realm));
    },
    openRealm: id => openRealm(id),
    hasArtifact: id => profile.artifacts.includes(id),
    collectArtifact: id => {
      if (typeof id !== 'string' || !/^memory-[a-z]+$/.test(id) || profile.artifacts.includes(id)) return false;
      profile.artifacts.push(id);
      profile.coins += 10;
      profile.xp += 15;
      save();
      notify('Kryształ pamięci zebrany: +10 monet, +15 XP');
      return true;
    },
    artifactCount: () => profile.artifacts.length
  });
}
