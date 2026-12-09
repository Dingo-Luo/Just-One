import {configured,firebaseConfig} from './config.js';
import {WORDS,categoryFor,normalize,validateClue,finalClues,revealed,submissionsClosed} from './game.js';
const app=document.querySelector('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={},uid,api,offset=0,busy=false;
const demo=new URLSearchParams(location.search).has('demo');
const now=()=>Date.now()+offset;
const hostView=()=>location.hash==='#host';
const list=obj=>Object.entries(obj||{});
const mine=()=>state.players?.[uid];
const isHost=()=>state.hostId===uid;
function notify(message){document.querySelector('#toast')?.remove();const el=document.createElement('div');el.id='toast';el.setAttribute('role','alert');el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),6500);}
async function action(fn){if(busy)return;busy=true;try{await fn();}catch(e){notify(e.message||'Could not save. Check your connection.');}finally{busy=false;}}
function receive(value){state=value||{};render();}
async function connect(){
 if(demo){
  uid=sessionStorage.getItem('one-demo-id')||crypto.randomUUID();sessionStorage.setItem('one-demo-id',uid);
  const read=()=>JSON.parse(localStorage.getItem('one-christmas-demo')||'{}');
  api={update:async changes=>{const s=read();for(const [path,val] of Object.entries(changes)){const parts=path.split('/');let o=s;for(const p of parts.slice(0,-1))o=o[p]??={};if(val===null)delete o[parts.at(-1)];else o[parts.at(-1)]=val;}localStorage.setItem('one-christmas-demo',JSON.stringify(s));receive(s);},claim:async()=>{const s=read();if(!s.hostId)await api.update({hostId:uid});}};
  addEventListener('storage',e=>{if(e.key==='one-christmas-demo')receive(read());});receive(read());document.querySelector('#connection').textContent='Local demo · this browser only';return;
 }
 if(!configured){render();document.querySelector('#connection').textContent='Setup needed';return;}
 try{
  const [{initializeApp},{getAuth,signInAnonymously},{getDatabase,ref,onValue,update,runTransaction}]=await Promise.all([
   import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js'),
   import('https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js')]);
  const fb=initializeApp(firebaseConfig);uid=(await signInAnonymously(getAuth(fb))).user.uid;const db=getDatabase(fb);
  api={update:changes=>update(ref(db,'game'),changes),claim:()=>runTransaction(ref(db,'game/hostId'),current=>current||uid)};
  onValue(ref(db,'.info/serverTimeOffset'),s=>{offset=s.val()||0;});
  onValue(ref(db,'.info/connected'),s=>{document.querySelector('#connection').textContent=s.val()?'Connected':'Reconnecting…';});
  onValue(ref(db,'game'),s=>receive(s.val()),e=>{app.innerHTML=`<div class="error">${esc(e.message)}</div><p>Check your Firebase database rules and configuration.</p>`;});
 }catch(e){app.innerHTML=`<h1>Couldn’t connect</h1><div class="error">${esc(e.message)}</div><p>Check Firebase setup and reload this page.</p>`;}
}
function setup(){return `<div class="hero"><p class="eyebrow">Your Christmas games night</p><h1>One word.<br>A whole lot of guessing.</h1><p>The phone companion for your table: join a team, give a clue, and hope nobody thinks quite like you.</p></div><div class="card"><h2>Connect your game first</h2><p>To play across phones, add your Firebase web configuration to <strong>config.js</strong>. Follow the included README for GitHub Pages and Firebase setup.</p><a class="button" href="?demo=1#host">Try the local demo</a><p class="small muted" style="margin-top:16px">The demo syncs tabs in this browser only. It does not connect different phones.</p></div>`;}
function render(){
 if(!configured&&!demo){app.innerHTML=setup();return;}
 if(!api)return;
 const active=document.activeElement;
 const drafts={};for(const el of app.querySelectorAll('input,select,textarea'))drafts[el.id]=el.value;
 const focus=active?.id,selection=active?.selectionStart;
 app.innerHTML=`${demo?'<div class="notice">Local demo — open this same URL in another tab to try a player. Different phones need Firebase setup.</div>':''}${hostView()?renderHost():renderPlayer()}`;
 for(const [id,value]of Object.entries(drafts)){const el=document.getElementById(id);if(el&&el.dataset.persist!=='no'&&(el.tagName!=='SELECT'||Array.from(el.options).some(option=>option.value===value)))el.value=value;}
 if(focus){const el=document.getElementById(focus);el?.focus();if(typeof selection==='number'&&el?.setSelectionRange)try{el.setSelectionRange(selection,selection);}catch{}}
 bind();tick();
}
function renderHost(){
 if(!state.hostId)return `<div class="hero"><p class="eyebrow">Host desk</p><h1>Bring your table together.</h1><p>Create teams, start each round, and award points when your guessers call out.</p><button data-action="claim">Set up this game as host</button></div>`;
 if(!isHost())return `<div class="card"><h1>The host is already connected.</h1><p>Use the browser that first set up this game for host controls.</p><a class="button" href="#play">Join as a player</a></div>`;
 const teams=list(state.teams),players=list(state.players),r=state.round,show=revealed(r),review=submissionsClosed(r,now())&&!revealed(r);
 const words=state.words||WORDS,used=state.used||{},remaining=words.map((w,i)=>[i,w]).filter(([i])=>!used[i]);
 return `<p class="eyebrow">Host desk</p><div class="row between"><h1>Your Christmas table.</h1><span class="badge">${players.length} players · ${teams.length} teams</span></div>
 <div class="card"><div class="row between"><h2>${r?(show?'Time to guess':review?'Review every team’s clues':'Clues are coming in'):'Ready when you are'}</h2>${r&&!show&&!review?'<span class="timer" data-timer></span>':''}</div>
 ${r?`<p class="muted">Round ${state.roundNumber||1} · secret answer</p><p class="badge">${esc(categoryFor(r.target))}</p><div class="target">${esc(r.target)}</div>${!show?(review?'<p>Players are waiting. Check each team’s clues below, hide any invalid entries, then reveal the final lists.</p><button class="gold" data-action="reveal">Reveal clues to all teams</button>':'<button class="gold" data-action="end">End submissions & review clues</button>'):'<p>Guessers call out their answers. Award points below, then start the next word.</p>'}`:'<p>Create at least two players per team, then start your first word.</p>'}
 ${!r||show?`<form id="start-form"><label for="next-word">Next word</label><select id="next-word">${remaining.map(([i,w])=>`<option value="${i}">${esc(w)} · ${esc(categoryFor(w))}</option>`).join('')}</select><button type="button" class="secondary" id="random-word" ${!remaining.length?'disabled':''}>Pick a random word</button> <button ${!remaining.length||!teams.length||teams.some(([id])=>players.filter(([,p])=>p.teamId===id).length<2)?'disabled':''}>${r?'Start next round':'Start round'} · 60 seconds</button></form>${!remaining.length?'<p>All words played. Reset scores and rounds below to play again.</p>':''}`:''}</div>
 <div class="grid">${teams.map(([id,t])=>{
  const members=players.filter(([,p])=>p.teamId===id),assignments=list(r?.assignments).filter(([,a])=>a.teamId===id),guesser=assignments.find(([,a])=>a.guesser),clueGivers=assignments.filter(([,a])=>!a.guesser),submitted=clueGivers.filter(([pid])=>r?.clues?.[pid]);
  return `<section class="card"><div class="row between"><h2>${esc(t.name)}</h2><span class="score">${t.score||0}</span></div>${r?`<p>Guesser: <strong>${esc(guesser?.[1].name||'Joining next round')}</strong><br><span class="muted">${submitted.length}/${clueGivers.length} clues submitted</span></p>`:''}${members.map(([pid,p])=>`<div class="member row between"><span>${esc(p.name)}</span>${!r||show?`<button class="secondary small" data-remove="${pid}">Remove</button>`:''}</div>`).join('')}${members.length<2?'<p class="small muted">Needs at least 2 players to start.</p>':''}
  ${r&&(show||review)?`<ul class="clues">${finalClues(r,id).map(w=>`<li>${esc(w)}</li>`).join('')}</ul>${show?`<button class="gold" data-point="${id}" ${r.awarded?.[id]?'disabled':''}>${r.awarded?.[id]?'Point awarded':'+1 point'}</button>${r.awarded?.[id]?` <button class="secondary" data-undo="${id}">Undo</button>`:''}`:''}<details ${review?'open':''}><summary>Review submitted clues</summary><p class="small muted">All exact duplicates are removed. Hide other invalid clues manually.</p>${submitted.map(([pid,a])=>`<div class="member row between"><span>${esc(a.name)}: <strong>${esc(r.clues[pid].word)}</strong></span><button class="secondary small" data-exclude="${pid}">${r.excluded?.[pid]?'Restore':'Hide'}</button></div>`).join('')}</details>`:''}</section>`;
 }).join('')}</div>
 ${!r||show?`<div class="card"><h2>Teams</h2><form id="team-form"><label for="team-name">New team name</label><input id="team-name" maxlength="30" required placeholder="The Snowflakes"><button>Create team</button></form>${teams.map(([id,t])=>`<p class="row between"><span>${esc(t.name)}</span><button class="danger small" data-delete-team="${id}">Delete team</button></p>`).join('')}</div>`:''}
 <details class="card"><summary>Word list & game settings</summary><p>Categories are shown to everyone. All 22 of your Christmas answers are included.</p><ol class="wordlist">${words.map((w,i)=>`<li>${esc(w)} · ${esc(categoryFor(w))} ${used[i]?'✓':''}</li>`).join('')}</ol>${!r||show?`<form id="words-form"><label for="word-editor">Edit answers (one per line)</label><textarea id="word-editor">${esc(words.join('\n'))}</textarea><button class="secondary">Save list & reset rounds</button></form><p class="small muted">This clears the current round and used-word history, keeping teams and scores.</p><button class="danger" data-action="reset">Reset scores & rounds</button>`:'<p>Finish submissions to edit the word list or reset the game.</p>'}</details>`;
}
function renderPlayer(){
 const p=mine(),teams=list(state.teams),r=state.round;
 if(!p||!state.teams?.[p.teamId])return `<div class="hero"><p class="eyebrow">Everyone at the table</p><h1>A little clue.<br>A Christmas miracle.</h1><p>Join your team. Keep your clues secret. Help your guesser find the answer.</p></div><div class="card"><h2>Take your seat</h2>${!teams.length?'<p class="muted" role="status">Waiting for the host to create teams…</p>':`<form id="join-form"><label for="player-name">Your name</label><input id="player-name" autocomplete="given-name" maxlength="30" required placeholder="e.g. Alex"><label for="player-team">Your team</label><select id="player-team">${teams.map(([id,t])=>`<option value="${id}">${esc(t.name)}</option>`).join('')}</select><button>Join team</button></form>`}</div>`;
 const team=state.teams[p.teamId],a=r?.assignments?.[uid],show=revealed(r,now());
 const review=submissionsClosed(r,now())&&!show;
 const heading=`<div class="row between"><p class="eyebrow">${esc(team.name)} · ${esc(p.name)}</p><span class="badge">${team.score||0} points</span></div>${r?`<p class="badge">${esc(categoryFor(r.target))}</p>`:''}`;
 if(!r||!a)return `${heading}<div class="card quiet waiting"><h1>You’re in.</h1><p>Waiting for the host to ${r?'start the next round':'press start'}.</p><p class="muted">Your role is chosen automatically each round.</p></div>${leaveButton()}`;
 if(show){const clues=finalClues(r,a.teamId);return `${heading}<p class="eyebrow">Round ${state.roundNumber} · ${a.guesser?'You’re the guesser':'Clues revealed'}</p><h1>${a.guesser?'What’s the answer?':'Let your guesser think.'}</h1><div class="card"><h2>Your team’s final clues</h2>${clues.length?`<ul class="clues">${clues.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:'<p>No clues survived this round. You can still try a guess!</p>'}<p class="muted">${a.guesser?'Say your answer out loud to the host. You get one guess.':'Keep quiet while your guesser makes their one guess.'}</p></div><p class="muted">Waiting for the host to start the next word.</p>${leaveButton()}`;}
 if(review)return `${heading}<div class="card quiet waiting"><h1>The host is reviewing clues.</h1><p>Submissions are closed. Your team’s final list will appear when the host presses Reveal clues.</p></div>`;
 if(a.guesser)return `${heading}<div class="card quiet waiting"><h1>You’re the guesser.</h1><p>Your team is writing clues.<br>Your clue list will appear after the host reviews and reveals it.</p></div><span class="hidden" data-timer></span>`;
 const saved=r.clues?.[uid];return `${heading}<div class="row between"><p class="eyebrow">Round ${state.roundNumber} · You’re giving a clue</p><span class="timer" data-timer></span></div><div class="card"><p class="muted">Help your guesser find</p><div class="target">${esc(r.target)}</div><form id="clue-form"><label for="clue">Your one-word clue</label><input id="clue" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(saved?.word||'')}" required><button>${saved?'Update clue':'Submit clue'}</button></form>${saved?'<p role="status" class="muted" style="margin-top:16px">Clue saved. You can change it until time runs out.</p>':''}<p class="small muted">No talking. No words from the answer. Matching clues will all disappear. Avoid translations, sound tricks, and forms of the answer.</p></div>`;
}
function leaveButton(){return '<button class="secondary" data-action="leave">Leave team</button>';}
function bind(){
 document.querySelector('[data-action="claim"]')?.addEventListener('click',()=>action(()=>api.claim()));
 document.querySelector('#join-form')?.addEventListener('submit',e=>{e.preventDefault();const name=document.querySelector('#player-name').value.trim(),teamId=document.querySelector('#player-team').value;if(name&&state.teams?.[teamId])action(()=>api.update({[`players/${uid}`]:{name,teamId,joinedAt:now()}}));});
 document.querySelector('#team-form')?.addEventListener('submit',e=>{e.preventDefault();const name=document.querySelector('#team-name').value.trim();if(name)action(async()=>{await api.update({[`teams/${crypto.randomUUID()}`]:{name,score:0}});document.querySelector('#team-name').value='';});});
 document.querySelector('#start-form')?.addEventListener('submit',e=>{e.preventDefault();action(startRound);});
 document.querySelector('#random-word')?.addEventListener('click',()=>{const select=document.querySelector('#next-word');const options=Array.from(select.options).filter(option=>!option.disabled);if(options.length){select.value=options[Math.floor(Math.random()*options.length)].value;select.focus();}});
 document.querySelector('[data-action="end"]')?.addEventListener('click',()=>action(()=>api.update({'round/phase':'review'})));
 document.querySelector('[data-action="reveal"]')?.addEventListener('click',()=>action(()=>{if(!isHost()||!submissionsClosed(state.round,now()))return;return api.update({'round/phase':'reveal'});}));
 document.querySelector('#clue-form')?.addEventListener('submit',e=>{e.preventDefault();const word=document.querySelector('#clue').value.trim();const error=validateClue(word,state.round.target);if(error){notify(error);return;}if(submissionsClosed(state.round,now())){render();notify('Submissions have closed.');return;}action(()=>api.update({[`round/clues/${uid}`]:{word}}));});
 document.querySelector('[data-action="leave"]')?.addEventListener('click',()=>action(()=>api.update({[`players/${uid}`]:null})));
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>action(()=>api.update({[`players/${b.dataset.remove}`]:null})));
 document.querySelectorAll('[data-point]').forEach(b=>b.onclick=()=>action(async()=>{const id=b.dataset.point;if(!state.round.awarded?.[id])await api.update({[`teams/${id}/score`]:(state.teams[id].score||0)+1,[`round/awarded/${id}`]:true});}));
 document.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>action(()=>api.update({[`teams/${b.dataset.undo}/score`]:Math.max(0,(state.teams[b.dataset.undo].score||0)-1),[`round/awarded/${b.dataset.undo}`]:null})));
 document.querySelectorAll('[data-exclude]').forEach(b=>b.onclick=()=>action(()=>api.update({[`round/excluded/${b.dataset.exclude}`]:state.round.excluded?.[b.dataset.exclude]?null:true})));
 document.querySelectorAll('[data-delete-team]').forEach(b=>b.onclick=()=>{if(!confirm('Delete this team? Its players will need to join another team.'))return;action(async()=>{const changes={[`teams/${b.dataset.deleteTeam}`]:null};for(const[id,p]of list(state.players))if(p.teamId===b.dataset.deleteTeam)changes[`players/${id}`]=null;await api.update(changes);});});
 document.querySelector('[data-action="reset"]')?.addEventListener('click',()=>{if(confirm('Reset all scores and rounds? Teams and players stay.'))action(()=>api.update({...Object.fromEntries(list(state.teams).map(([id])=>[`teams/${id}/score`,0])),round:null,roundNumber:0,used:null,guesserCounts:null}));});
 document.querySelector('#words-form')?.addEventListener('submit',e=>{e.preventDefault();const words=document.querySelector('#word-editor').value.split('\n').map(w=>w.trim()).filter(Boolean);if(!words.length||words.length>200||words.some(w=>w.length>120)){notify('Enter 1–200 answers, each under 120 characters.');return;}if(confirm('Save this list and reset the current round and word history?'))action(()=>api.update({words,round:null,roundNumber:0,used:null,guesserCounts:null}));});
}
async function startRound(){
 const index=Number(document.querySelector('#next-word').value),words=state.words||WORDS;
 if(!words[index]||state.used?.[index])return;
 const assignments={},counts={...(state.guesserCounts||{})};
 for(const [teamId]of list(state.teams)){
  const members=list(state.players).filter(([,p])=>p.teamId===teamId).sort(([id,a],[jd,b])=>(counts[id]||0)-(counts[jd]||0)||a.joinedAt-b.joinedAt||id.localeCompare(jd));
  if(members.length<2)throw Error('Each team needs at least two players.');
  const guesserId=members[0][0];counts[guesserId]=(counts[guesserId]||0)+1;
  for(const[id,p]of members)assignments[id]={teamId,name:p.name,guesser:id===guesserId};
 }
 await api.update({round:{id:crypto.randomUUID(),target:words[index],phase:'submission',endsAt:now()+60000,assignments},roundNumber:(state.roundNumber||0)+1,[`used/${index}`]:true,guesserCounts:counts});
}
let lastStage='';
function tick(){const r=state.round;const stage=r?`${r.id}:${revealed(r)?'reveal':submissionsClosed(r,now())?'review':'submission'}`:'';for(const el of document.querySelectorAll('[data-timer]')){const seconds=Math.max(0,Math.ceil(((r?.endsAt||0)-now())/1000));el.textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}if(stage!==lastStage){lastStage=stage;render();}}
addEventListener('hashchange',render);setInterval(tick,250);connect();
