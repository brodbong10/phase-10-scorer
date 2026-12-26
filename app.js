"use strict";
// ───────── Rules ─────────
const STD = ["2 sets of 3","1 set of 3 + 1 run of 4","1 set of 4 + 1 run of 4","1 run of 7","1 run of 8","1 run of 9","2 sets of 4",
  "8 cards of one color", // house rule (the boxed rules say 7)
  "1 set of 5 + 1 set of 2","1 set of 5 + 1 set of 3"];
const POINTS = [["Cards 1 to 9",5],["Cards 10 to 12",10],["Skip",15],["Wild",25]];
const MODES = {classic:["Classic","Finish your phase to move up. The first to go out with Phase 10 done wins."],
  shared:["Everyone moves up","All players move to the next phase every round. After Phase 10, the lowest score wins."]};
const MAXP = 8, COL = ["#338ced","#e76624","#00a888","#d28e05","#e24d8b","#0aac23","#9887ef","#eb6263"];

// ───────── Saved data ─────────
// game.players[i].join = {k,t,ph,pts}: joined before round k+1, at time t, on phase ph, with pts points
// game.lock = can't be deleted until it is unlocked · game.nt = no times known (a past game that was pasted in)
// rounds[k][i] = {pts,done,auto,man,aw} (aw: 1 = first AW used, 2 = second, 3 = both) or null when that player had not joined yet · rt[k] = game clock when round k+1 ended
// The friends app (friends.html) is this same code with GUEST on: it only shows what was sent from the Share tab. It has its own place on the device, so it never touches the scorer
// Three names: Creator app = this app logged in, Play app = this app without a login, Watch app = friends.html, and live.html for live links (the same page with another name, so a chat shows "Watch Live")
// PLAY = the Watch app opened with one live game from a Play app. It has its own place too, so the creator's scores a viewer already had stay as they were
const GUEST = !!window.P10GUEST, PLAY = GUEST && /[?&]play\b/.test(location.search), KEY = PLAY ? "phase10scorer.play" : GUEST ? "phase10scorer.guest" : "phase10scorer.v1";
const NAMEMAX=20;   // letters in a name. Must stay above the loading below, which needs it
let S = {v:2,players:[],games:[]}, STORE_OK = true, LOADBAD = false;   // LOADBAD: saved games are there but could not be read. Then nothing is sent online, so the good copy there stays
try { const t = localStorage.getItem(KEY); if (t) S = clean(JSON.parse(t)); } catch (e) {
  STORE_OK = false; try { const t = localStorage.getItem(KEY), d = localStorage.getItem(KEY+".damaged"); if (t) { LOADBAD = true; if (!d || d.length <= t.length) localStorage.setItem(KEY+".damaged", t); STORE_OK = true; } } catch (_) {}
}
// Games set aside like that come back by themselves as soon as they can be read again (a later version of the app), if nothing new was made in the meantime
if (!GUEST && !LOADBAD && !S.games.length && !S.players.length) try { const d = localStorage.getItem(KEY+".damaged"); if (d) { S = clean(JSON.parse(d)); localStorage.setItem(KEY, JSON.stringify(S)); localStorage.removeItem(KEY+".damaged"); } } catch (e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { STORE_OK = false; } later(); }
// Rebuild every record field by field, so a damaged or edited backup can't break the app
function clean(d){
  if (!d || !Array.isArray(d.players) || !Array.isArray(d.games)) throw new Error("not a Phase 10 Scorer backup");
  const str=(x,n)=>String(x??"").slice(0,n), int=(x,a,b)=>Math.min(b,Math.max(a,Math.round(Number(x))||0)), id=x=>str(x,40).replace(/[^\w-]/g,""), T=9e15;
  const pl=p=>({id:id(p.id),name:str(p.name,NAMEMAX)||"Player",pl:int(p.pl,0,7),...(p.t==="k"||p.t==="q"?{t:p.t}:{})});
  const en=e=>e?{pts:e.pts==null?null:int(e.pts,0,999),done:!!e.done||e.pts===0,auto:!!e.auto,man:!!e.man,aw:int(e.aw,0,3)}:blank();
  const ph=x=>typeof x==="string"&&x.length<2e5&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x)?{photo:x}:{};   // only on the player, never copied into games
  return {v:2,players:d.players.map(p=>({...pl(p),...ph(p.photo)})),games:d.games.map(g=>{
    const ps=g.players.map(p=>{const q=pl(p); if(p.join) q.join={k:int(p.join.k,0,999),t:int(p.join.t,0,T),ph:int(p.join.ph,1,10),pts:int(p.join.pts,0,9999)}; return q;}), n=ps.length;
    if(n<2||!Array.isArray(g.rounds)) throw new Error("damaged game");
    const line=(r,k)=>ps.map((p,i)=>p.join&&p.join.k>k?null:en(r?.[i])), ov={};
    for(const k in g.ov||{}) ov[int(k,0,999)]=int(g.ov[k],0,n-1);
    return {id:id(g.id),start:int(g.start,0,T),endAt:g.endAt?int(g.endAt,0,T):null,ended:!!g.ended,hidden:!!g.hidden,...(g.lock?{lock:true}:{}),...(g.nt?{nt:true}:{}),paused:g.paused?int(g.paused,0,T):null,off:int(g.off,0,T),
      mode:g.mode==="shared"?"shared":"classic",phases:STD.map((p,i)=>str(g.phases?.[i],60)||p),players:ps,track:!!g.track,first:int(g.first,0,n-1),ov,
      rounds:g.rounds.map((r,k)=>line(r,k).map(e=>e&&{...e,pts:e.pts??0})),rt:g.rounds.map((_,k)=>g.rt?.[k]==null?null:int(g.rt[k],0,T)),draft:line(g.draft,g.rounds.length)};
  })};
}
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function blank(){ return {pts:null,done:false,auto:false}; }
const newLine = g => g.players.map(p=>p.join&&p.join.k>g.rounds.length?null:blank());
const plural = (n,w) => n+" "+w+(n===1?"":"s");
const nth = n => ["1st","2nd","3rd"][n-1]||n+"th";

// ───────── Game engine: everything is worked out from the list of rounds ─────────
// ph = phases completed (0-10), tot = points. hist[k] = state after k rounds
function replay(g, upto=g.rounds.length){
  let ph=g.players.map(p=>p.join?p.join.ph-1:0), tot=g.players.map(p=>p.join?p.join.pts:0), overAt=null, win=null; const hist=[{ph,tot}];
  for(let k=0;k<upto;k++){ const r=g.rounds[k];
    ph=ph.map((p,i)=>r[i]&&(g.mode==="shared"||r[i].done)?Math.min(10,p+1):p);
    tot=tot.map((t,i)=>t+(r[i]?r[i].pts:0)); hist.push({ph,tot});
    // Classic: the game ends only when someone GOES OUT (0 points) with Phase 10 complete, and that player wins.
    // Phase 10 done without going out: the game goes on and the others can still catch up.
    if(overAt==null){ if(g.mode==="shared"){ if(ph.some(p=>p===10)) overAt=k+1; }
      else { const w=r.findIndex((e,i)=>e&&e.pts===0&&ph[i]===10); if(w>=0){ overAt=k+1; win=w; } } }
  }
  return {ph,tot,hist,overAt,win};
}
const finished = g => g.ended || replay(g).overAt!=null;
// Best first: more phases, then fewer points
function ranks(st){
  const w=st.win??-1, cmp=(a,b)=>(b===w)-(a===w)||st.ph[b]-st.ph[a]||st.tot[a]-st.tot[b], order=st.ph.map((_,i)=>i).sort((a,b)=>cmp(a,b)||a-b), rank=[];
  order.forEach((p,k)=>rank[p]=k&&cmp(order[k-1],p)===0?rank[order[k-1]]:k+1);
  return {order,rank};
}
const winners = g => { const r=ranks(replay(g)); return r.order.filter(i=>r.rank[i]===1); };
// Dealer: whoever scored the most points in the round before (that round only). Equal: the higher total deals.
function dealer(g,k=g.rounds.length){
  if(g.ov[k]!=null) return g.ov[k]; if(!k) return g.first;
  const r=g.rounds[k-1],tot=replay(g,k).tot; let b=-1;
  r.forEach((e,i)=>{ if(e&&(b<0||e.pts>r[b].pts||(e.pts===r[b].pts&&tot[i]>tot[b]))) b=i; });
  return b<0?g.first:b;
}
const names = a => a.length<2?a.join(""):a.slice(0,-1).join(", ")+" & "+a.at(-1);
// Clock
const elapsed = g => Math.max(0,(g.endAt||g.paused||Date.now())-g.start-g.off);
const hms = ms => {const s=Math.floor(ms/1000),p=x=>String(x).padStart(2,"0");return (s>=3600?Math.floor(s/3600)+":"+p(Math.floor(s/60)%60):Math.floor(s/60))+":"+p(s%60);};
// A game that ends is locked at once, so it can't be deleted by accident. Going on with it (keep playing, undo) opens the lock, and the next end locks it again
const stopClock = g => { g.endAt=g.paused||Date.now(); g.paused=null; g.lock=true; };
const runClock = g => { const t=g.endAt||g.paused; if(g.endAt) delete g.lock; if(t) g.off+=Date.now()-t; g.endAt=g.paused=null; };
const roundMs = g => g.rounds.map((_,k)=>g.rt[k]==null||(k&&g.rt[k-1]==null)?null:Math.max(0,g.rt[k]-(k?g.rt[k-1]:0)));

// ───────── Funny titles: one for every player, picked from what really happened ─────────
// Fill {x} placeholders in a list of [title, comment]
const X=(a,v={})=>a.map(p=>p.map(s=>s.replace(/\{(\w)\}/g,(_,q)=>v[q])));
function roasts(g){
  const st=replay(g),R=ranks(st),n=g.players.length,out=[],used=new Set(); let seed=[...g.id].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
  const pick=a=>a[(seed=(seed*1103515245+12345)>>>0,(seed>>>8)%a.length)];
  const F=g.players.map((p,i)=>{const e=g.rounds.map(r=>r[i]).filter(Boolean);let run=0,stuck=0,at=0,ph=p.join?p.join.ph:1;
    e.forEach(x=>{if(ph>10) return; if(g.mode==="shared"||x.done){ph++;run=0;}else if(++run>stuck){stuck=run;at=ph;}});
    return {zero:e.filter(x=>x.pts===0).length,max:Math.max(0,...e.map(x=>x.pts)),stuck,at,n:e.length};});
  const most=(i,k)=>F[i][k]===Math.max(...F.map(f=>f[k])), w=R.order.filter(i=>R.rank[i]===1), last=R.order[n-1];
  const give=(i,opts)=>{const o=opts.filter(x=>!used.has(x[0])); if(!o.length) return false; const c=pick(o); used.add(c[0]); out[i]={t:c[0],c:c[1]}; return true;};
  R.order.forEach((i,pos)=>{ const f=F[i],gap=st.tot[i]-st.tot[w[0]];
    if(w.includes(i)&&give(i,[["The Phase Boss","Please check their sleeves."],["Card Royalty","Will mention this for the next three weeks."],["Unfairly Lucky","Says it was all skill."],["Main Character","Everyone else was just in the background."],
      ["Certified Card Shark","Smiled way too much the whole game."],["The Final Boss","Nobody was ready."],["Undisputed Champion","Already asking for a trophy."],["Lucky Socks","Wearing them again next time, unwashed."],
      ["Too Good to Be Fair","A full investigation has been opened."],["The Mastermind","Planned this since the first shuffle."],["Group Chat Legend","The screenshot is already posted."],["Retired Undefeated","Says they won't play again. They will."],
      ["Smug Mode On","Will not stop humming."],["Born for This","Shuffled in the womb."],["Winner Winner","Somebody owes them dinner."],["Professional Gloater","Training for this moment for years."],
      ["Card Whisperer","The deck just listens to them."],["Ten Out of Ten","Would beat everyone again."],["Suspiciously Calm","Knew exactly what was coming."],["House Rules Expert","Won by rules only they remember."],...X(XE.win)])) return;
    if(i===last&&n>2&&give(i,[["Points Billionaire","If high score won, this was a masterclass."],["Emotional Support Player","Somebody had to make the others look good."],["Card Collector","Came to play, stayed to collect."],["Just Warming Up","Will be ready in about four more games."],
      ["Participation Trophy","It's the taking part that counts. Apparently."],["Generous Soul","Let everyone else win. On purpose, surely."],["Wrong Game","Thought it was lowest phase wins."],["Points Hoarder","Kept every card like it was rent money."],
      ["Comeback Loading","Loading... still loading..."],["Card Museum","Holding a full collection, on display all night."],["Brave Effort","Very brave. Not very effective."],["Rebuilding Year","Next season is the one."],
      ["Fan Favourite","Everyone was cheering. For the others."],["Deck Sponge","Absorbed every card on the table."],["Moral Victory","The only kind of victory today."],["Plot Twist Pending","The twist was supposed to come. It didn't."],
      ["Sunday League","Plays for the love of the game."],["The Opening Act","Warmed up the crowd for the winner."],...X(XE.last)])) return;
    if(g.players[i].join&&give(i,[["Fashionably Late",`Joined in round ${g.players[i].join.k+1} and acted like nothing happened.`],["Better Late Than Never",`Showed up in round ${g.players[i].join.k+1}. Still blamed the traffic.`],["Surprise Guest",`Walked in at round ${g.players[i].join.k+1} like they owned the table.`],...X(XE.late,{k:g.players[i].join.k+1})])) return;
    if(pos===1&&st.ph[i]===st.ph[w[0]]&&gap>0&&gap<=30&&give(i,[["So Close It Hurts",`Lost by ${gap} points. We don't talk about it.`],["Photo Finish",`${gap} points short. Asking for a recount.`],["Silver Lining",`Only ${gap} points away. Still not over it.`],["Robbed",`Lost by ${gap}. Filing a complaint.`],...X(XE.close,{g:gap})])) return;
    if(f.stuck>=3&&most(i,"stuck")&&give(i,[[`Mayor of Phase ${f.at}`,`Stayed there ${f.stuck} extra rounds. Should be paying rent.`],[`Phase ${f.at} Resident`,`Got a mailbox there after ${f.stuck} extra rounds.`],["Stuck in Traffic",`Sat on phase ${f.at} for ${f.stuck} extra rounds. Honked a lot.`],["Unpacked and Settled",`Moved into phase ${f.at} for ${f.stuck} extra rounds. Hung pictures.`],...X(XE.stuck,{f:f.at,s:f.stuck})])) return;
    if(f.zero>=2&&most(i,"zero")&&give(i,[["Allergic to Cards",`Scored 0 in ${f.zero} rounds. Very suspicious.`],["Speed Runner",`Out first ${f.zero} times. Was anyone else even playing?`],["Empty Hands Club",`${f.zero} rounds with nothing left. Founder and president.`],["Card Ninja",`Vanished ${f.zero} times without a trace.`],...X(XE.zero,{z:f.zero})])) return;
    if(f.max>=50&&most(i,"max")&&give(i,[["Human Card Shelf",`Held ${f.max} points in one round. Strong arms.`],["Heavy Lifter",`Carried ${f.max} points in a single round. Do they need a hand?`],["Walking Deck",`${f.max} points in one round. Brought the whole box home.`],["Ouch",`${f.max} points in one round. Someone check on them.`],...X(XE.big,{m:f.max})])) return;
    if(f.n>2&&!f.zero&&give(i,[["Never Lets Go","Not one 0 all game. Keeps cards like family photos."],["Commitment Issues","Never fully emptied their hand. Not once."],["Sentimental Hoarder","Couldn't let a single card go all game."],...X(XE.never)])) return;
    give(i,[["Here for the Snacks","The game was a nice bonus."],["Silent but Dangerous","Mostly silent."],["Skip Card Magnet","Has seen more skips than turns."],["Strategic Genius","Nobody understood the strategy. Including them."],["One More Round","Has said it five times already."],["Professional Shuffler","Great hands. Terrible cards."],["Almost Had It","Needed just one card. Every single round."],["Blames the Dealer","Even when they were the dealer."],
      ["Wild Card Collector","Saved every wild for a day that never came."],["Poker Face","Nobody could read them. Including the cards."],["Table Talker","Talked more than they played."],["The Philosopher","Had a theory about every card."],
      ["Sore Loser in Training","Practising the face for next time."],["Cheerleader","Clapped for everyone, beat no one."],["The Negotiator","Tried to trade cards. That isn't allowed."],["Overthinker","Took four minutes to discard a 3."],
      ["Middle Child","Not first, not last, just vibing."],["Phone Checker","Played one-handed most of the night."],["Secret Agent","Nobody knows what they were doing. Neither do they."],["The Commentator","Narrated every turn like live sport."],
      ["Rule Lawyer","Read the box out loud. Twice."],["Comfortably Average","Perfectly balanced, as all things should be."],["Discard Pile Fan","Gave the next player everything they wanted."],["The Optimist","Was sure the next card would be the one."],
      ["Snack Guardian","Protected the chips with their life."],["Lucky Charm","Brought luck to everyone except themselves."],["Card Counter","Counted every card. Still lost count."],["Drama Royalty","Every skip was a personal attack."],
      ["Chaos Agent","Skipped people just to feel something."],["Sleepy Player","Woke up for their turn. Usually."],["Tactical Genius","The tactics are still under review."],["Shuffle Critic","Didn't like a single shuffle all night."],
      ["Quietly Furious","Smiling on the outside."],["The Strategist","Had a plan. The cards had other plans."],["Mid-Table Legend","Living proof that the middle is fine."],["Pick-Up Artist","Drew from the deck. Always the deck."],...X(XE.mid)]);
  });
  return out;
}

// ───────── Live titles: a fresh funny title + comment for every player after each round ─────────
const LIVE={
  start:[["Clean Slate","Zero points. Peak performance."],["Full of Hope","Hasn't seen their cards yet."],["Warming Up","Stretching the shuffling fingers."],["Fresh Start","Everyone is a winner. For now."],["Big Talk","Already promised to win."],["Ready-ish","Mostly ready. Kind of."],["Calm Before the Storm","The storm is being shuffled."],["Lucky Seat","Picked the lucky chair. Allegedly."],["Game Face On","It's a bit much, honestly."],["Confident","Too confident for round one."]],
  lead:[["Top of the Table","Enjoy it while it lasts."],["Running Away","Someone stop them."],["Pace Setter","Everyone else is just following."],["Front Runner","Looking over their shoulder a lot."],["Leader of the Pack","Already practising the speech."],["Wearing the Crown","It's heavy. They don't mind."],["Number One","Don't let it go to your head. Too late."],["In Charge","Acting like they own the deck."],["Way Too Comfortable","Leaning back in the chair now."],["Hunted","Everyone is coming for them."],["Smug Mode","That smile is getting annoying."],["Untouchable","For now."]],
  last:[["Bottom of the Pile","Saving the best for last."],["Slow Burner","Any minute now."],["Underdog","Everyone loves an underdog. Nobody bets on one."],["Chasing","Can see the others. Far away."],["Needs a Plot Twist","This story needs one badly."],["Late Bloomer","Still blooming."],["Building Suspense","Making it dramatic on purpose."],["Scenic Route","No rush. Apparently."],["Last but Not Least","Okay. Last."],["Comeback Loading","Loading... still loading..."],["Points Magnet","Points just love them."],["It's Fine","Everything is fine. Totally fine."]],
  out:[["Gone in a Flash","Out before anyone blinked."],["Empty Hands","Nothing to see here."],["Speedy","Left everyone holding cards."],["Clean Getaway","Zero points. Zero regrets."],["Show-off","Went out and made it look easy."],["Ninja","Didn't even see them leave."]],
  big:[["Ouch","{p} points that round. Breathe."],["Heavy Hands","Got stuck holding {p} points."],["Card Sponge","Soaked up {p} points."],["Rough Round","{p} points. We won't mention it."],["Collector's Edition","{p} points of premium cards."]],
  stuck:[["Phase {f} Again","Round {s} on this phase. Getting comfy."],["Stuck on Repeat","Phase {f} for {s} rounds now."],["Long Stay","Phase {f} should start charging rent."],["Not Moving","{s} rounds on phase {f}. Still believing."],["Season Ticket","Bought a pass for phase {f}."]],
  made:[["Moving Up","Phase done. Smug face loading."],["On the Move","One more phase down."],["Progress","Small steps. Still steps."],["Climbing","Up one phase. Showing off a bit."],["Look at Them Go","Someone's been practising."],["Nailed It","Didn't even sweat. Much."]],
  miss:[["Almost","So close. Again."],["Next Time","That phase is personally against them."],["Missing One Card","It's always one card."],["Thinking Face","Stared at their hand for ages."],["Blames the Shuffle","Definitely the shuffle's fault."],["Not Today","Phase said no."]],
  fin:[["At the Finish Line","Phase 10 done. Just needs an empty hand."],["One Step from Glory","All phases done. Go out already."],["Waiting to Pounce","Phase 10 complete. Watching the door."],["Victory Lap Pending","Everything done except the last trick."],["Almost a Legend","Needs one clean hand to make history."]],
  mid:[["Quietly Lurking","Watch out for this one."],["Mid-Table Hero","Not first, not last. Balanced."],["Sneaky","Nobody is watching them. Big mistake."],["Hanging In","Doing just fine. Probably."],["Dark Horse","Has a plan. Maybe."],["Just Vibing","Here for a good time."],["Under the Radar","Flying low, plotting high."],["Steady Eddie","Not exciting. Not bad either."]]};
for(const k in XL) LIVE[k].push(...XL[k]);
// The rounds before are worked out along the way, so a title that was already used in this game doesn't come back until its whole list is used up. The same on every phone
function liveTitles(g,k){ const H=replay(g,k).hist,seen=new Set(); let o; for(let j=0;j<=k;j++) o=liveRound(g,j,H,seen); return o; }
function liveRound(g,k,H,seen){
  const st=H[k],R=ranks(st),r=k?g.rounds[k-1]:null,out=[],used=new Set(),cl=g.mode==="classic";
  const on=g.players.map(p=>!p.join||p.join.k<=k), act=R.order.filter(i=>on[i]);
  const big=r?Math.max(0,...r.map(e=>e?e.pts:0)):0, n=act.length;
  act.forEach(i=>{ let seed=[...(g.id+k+"."+i)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7); seed=Math.imul(seed^seed>>>15,0x2c1b3c6d); seed=Math.imul(seed^seed>>>12,0x297a2d39); seed=(seed^seed>>>15)>>>0;
    const e=r&&r[i],ph=Math.min(10,st.ph[i]+1); let s=0; for(let j=k;j>0&&H[j-1]&&H[j].ph[i]===H[j-1].ph[i]&&g.rounds[j-1][i];j--) s++;
    const fill=t=>t.replace(/\{p\}/g,e?e.pts:0).replace(/\{f\}/g,ph).replace(/\{s\}/g,s+1);
    const list=!k||!e?LIVE.start:cl&&H[k].ph[i]===10?LIVE.fin:R.rank[i]===1?LIVE.lead:n>2&&i===act.at(-1)&&R.rank[i]>1?LIVE.last:e.pts===0?LIVE.out:e.pts>=50&&e.pts===big?LIVE.big:cl&&s>=2?LIVE.stuck:cl&&H[k].ph[i]>H[k-1].ph[i]?LIVE.made:cl?LIVE.miss:LIVE.mid;
    let o=list.filter(x=>!seen.has(x[0])); if(!o.length){ list.forEach(x=>seen.delete(x[0])); o=list.filter(x=>!used.has(x[0])); } if(!o.length) o=LIVE.mid.filter(x=>!used.has(x[0])); if(!o.length) o=list;
    const c=o[(seed>>>3)%o.length]; used.add(c[0]); seen.add(c[0]); out[i]={t:fill(c[0]),c:fill(c[1]),ph}; });
  return {R,st,act,out};
}
const cl10=(g,st,i)=>g.mode==="classic"&&st.ph[i]===10;
// ▲ ▼ places moved in the Players ranking. Only a finished game changes it, never a game being played
const arrow=n=>n?`<b class="mv ${n>0?"up":"dn"}" role="img" aria-label="${n>0?"up":"down"} ${plural(Math.abs(n),"place")}">${n>0?"▲":"▼"}${Math.abs(n)}</b>`:"";
// During a game the rank is the one in THIS game after the last round: most phases first, then fewest points (0 = no round played yet)
const ranked=(st,k)=>k?ranks(st).rank:st.ph.map(()=>0);
const rankText=n=>n?nth(n):"Start";
function liveStrip(g,k){
  const {st,act,out}=liveTitles(g,k),rk=ranked(st,k); act.sort((a,b)=>rk[a]-rk[b]||a-b);
  const F=facer(g.players); return `<div class="lb" aria-label="Players by rank">${act.map(i=>{const p=g.players[i],t=out[i];return `<div class="lc" style="--c:${COL[p.pl]}"><div class="row"><b class="sm" style="color:var(--c)">${rankText(rk[i])}</b><span class="dim sm">${cl10(g,st,i)?"10 done":`Phase ${t.ph}`}</span></div><div class="who">${F(i,"f26")}<b class="cut lnm">${esc(p.name)}</b></div><div class="row"><b class="lpt">${st.tot[i]}</b><b class="mc" aria-hidden="true">${cl10(g,st,i)?"✓":t.ph}</b></div><b class="sm lt">${esc(t.t)}</b><span class="dim sm lcm">${esc(t.c)}</span></div>`}).join("")}</div>`;
}

// ───────── Screen state ─────────
let U={view:"home",gid:null,edit:null,sheet:null,setup:null,scrub:null}, toastT=null, poster=null;
const $=s=>document.querySelector(s), G=()=>S.games.find(g=>g.id===U.gid);
const draft=()=>U.edit?U.edit.draft:G().draft, roundIx=()=>U.edit?U.edit.k:G().rounds.length;
const svg=d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PEN=svg("M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"), X_=svg("M6 6l12 12M18 6L6 18"), BACK=svg("M15 5l-7 7 7 7"), MORE=svg("M5 12h.01M12 12h.01M19 12h.01");
const steps=(n,c)=>`<div class="steps" style="--c:${COL[c]}" aria-hidden="true">${Array.from({length:10},(_,k)=>`<i class="${k<n?"on":""}"></i>`).join("")}</div>`;
const stairs=(n,c)=>`<div class="stairs" ${c==null?"":`style="--c:${COL[c]}"`} aria-hidden="true">${Array.from({length:10},(_,k)=>`<i style="--k:${k+1}" class="${k<n?"on":""} ${c==null&&k===9?"hot":""}"></i>`).join("")}</div>`;

// Friends app: looking only. Every button that isn't on this list is taken off the page, and tapping can't run anything else either
const LOOK=new Set("tab open close yes sf pbo share pshare psg psp psend update watch livelink forget".split(" ")), may=a=>!GUEST||LOOK.has(a);
function lookOnly(el){ if(GUEST) el.querySelectorAll("[data-a]").forEach(b=>{ if(may(b.dataset.a)) return; if(b.closest(".head")){ b.removeAttribute("data-a"); b.removeAttribute("data-v"); b.style.visibility="hidden"; } else b.remove(); }); }
function render(top){ $("#app").innerHTML={home,history:historyTab,stats,players,share:shareTab,setup,lineup,game,result,watch}[U.view](); lookOnly($("#app")); drawSheet(false); later(); if(top) scrollTo(0,0); wake(awake()); }
const awake=()=>U.view==="game"||U.view==="watch";   // the screen stays on during a game, also for who is watching
function go(view,extra={}){ if(PLAY&&!["home","result"].includes(view)) view="watch"; Object.assign(U,{view,sheet:null,edit:null,scrub:null,bin:null},extra); render(true); if(view==="result") makePoster(); if(view==="home"||PLAY) fresh(); }
function openSheet(t,x={}){ $("#toast").hidden=true; U.sheet={t,...x}; drawSheet(true);
  // Adding a name: the box is ready to type in at once (user's wish, also when saved names are shown above it)
  (t==="player"&&!x.id?$("#pname"):t==="join"?$("#sheet input:not([readonly])"):$("#sheet .sh")).focus({preventScroll:true}); }
function closeSheet(){ U.sheet=null; render(); }
function drawSheet(anim){
  const el=$("#sheet"),old=$("#sheet .sh"),y=old?old.scrollTop:0; el.hidden=!U.sheet; document.body.style.overflow=U.sheet?"hidden":"";
  if(!U.sheet){ el.innerHTML=""; return; }
  el.className=anim?"anim":""; el.innerHTML=`<div class="sh" role="dialog" aria-modal="true" tabindex="-1">${SH[U.sheet.t](U.sheet)}</div>`; lookOnly(el); if(!anim) $("#sheet .sh").scrollTop=y;
}
function toast(msg,label,fn){ clearTimeout(toastT); const t=$("#toast"); t.innerHTML=`<span>${esc(msg)}</span>${label?`<button>${label}</button>`:""}`; t.hidden=false;
  if(label) t.querySelector("button").onclick=()=>{t.hidden=true;fn();}; toastT=setTimeout(()=>t.hidden=true,label?6000:3000); }
let wl=null;
async function wake(on){ try{ if(on&&!wl&&navigator.wakeLock){ wl=await navigator.wakeLock.request("screen"); wl.addEventListener("release",()=>wl=null); } else if(!on&&wl){ await wl.release(); wl=null; } }catch(e){} }
document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ wake(awake()); fresh(); } });
// A phone keeps the app sleeping instead of starting it again, so look for a newer version each time it is opened.
// It is never swapped during a game, in New game or with a pop-up open: then it happens on the way back to the home page.
const VER=76;   // the same number as in sw.js
async function fresh(asked){
  if(!location.protocol.startsWith("http")) return asked&&toast(`This is version ${VER}`);
  let v; try{ v=+(await (await fetch("sw.js",{cache:"no-store"})).text()).match(/p10s-v(\d+)/)[1]; }catch(e){ return asked&&toast("Can't check now. Are you online?"); }
  if(v<=VER) return asked&&toast(`You have the newest version, ${VER}`);
  if(!asked&&(U.sheet||$("#crop")||$("#pick")||["game","setup","lineup","share"].includes(U.view)||document.hidden)) return;
  try{ const k="p10s-tried",t=JSON.parse(sessionStorage.getItem(k)||"[]"); if(!asked&&t[0]===v&&Date.now()-t[1]<6e4) return; sessionStorage.setItem(k,JSON.stringify([v,Date.now()])); }catch(e){ if(!asked) return; }
  location.reload();
}
setInterval(()=>{ const c=$("#clock"),g=G(); if(c&&g) c.textContent=clockText(g); document.querySelectorAll("[data-lt]").forEach(e=>{ const g=S.games.find(x=>x.id===e.dataset.lt); if(g) e.innerHTML=liveTime(g); }); },1000);
// Watch Live: the time runs on the viewer's own phone from when the game began, so it isn't behind. Only a pause arrives with the next check
const liveTime=g=>{ const t=elapsed(g),k=g.rounds.length,l=k?g.rt[k-1]:0; return `<span><b>${hms(t)}</b>${g.paused?"paused":"game time"}</span>${l==null||l>t?"":`<span><b>${hms(t-l)}</b>this round</span>`}`; };
const clockText=g=>g.paused?hms(elapsed(g))+" paused":hms(elapsed(g));

// Backup question, each time the app is opened: only for who isn't logged in (their games are nowhere else), and only when something is new since the last backup.
// Not in the middle of a game, and not twice within 10 minutes (the app can start again by itself for an update)
const BK=KEY+".bk", bkMark=()=>{ const t=JSON.stringify([S.players,done()]); let h=0; for(let i=0;i<t.length;i++) h=(h*31+t.charCodeAt(i))|0; return t.length+"."+h; };
function backedUp(){ try{ localStorage.setItem(BK,bkMark()); }catch(e){} }
function askBackup(){
  if(GUEST||ON||U.view!=="home"||U.sheet||!done().length||live().some(g=>g.start>Date.now()-432e5)) return;
  try{ if(localStorage.getItem(BK)===bkMark()||Date.now()-sessionStorage.getItem("p10s-bk")<6e5) return; sessionStorage.setItem("p10s-bk",Date.now()); }catch(e){}
  ask({title:"Save a backup now?",text:`Your ${plural(done().length,"game")} and ${plural(S.players.length,"player")} are only on this phone. With a backup you can get them back if the app is deleted or the phone is lost. Choose Save to Files to keep it.`,yes:"Save a backup",no:"Not now",fn:()=>A.backup()});
}
let hid=0; document.addEventListener("visibilitychange",()=>{ if(document.hidden) hid=Date.now(); else if(hid&&Date.now()-hid>18e5) askBackup(); });

// ───────── Home, history, stats ─────────
const tabs=()=>`<div class="bar"><nav>${(PLAY?[["home","Home"],["watch",`<i class="ld${live().length?" on":""}" aria-hidden="true"></i>Watch Live`]]:[["home","Home"],["history","History"],...(GUEST&&(liveUrl()||lvCode())?[["watch",`<i class="ld${live().length||(lvCode()&&lvOn)?" on":""}" aria-hidden="true"></i>Watch Live`]]:[]),["stats","Stats"],["players","Players"],...(GUEST?[]:[["share","Share"]])]).map(t=>`<button data-a="tab" data-v="${t[0]}" ${U.view===t[0]?'aria-current="page"':""}>${t[1]}</button>`).join("")}</nav></div>`;
const byDate=a=>a.sort((x,y)=>y.start-x.start), done=()=>byDate(S.games.filter(finished)), live=()=>byDate(S.games.filter(g=>!finished(g)));
const day=(t,o={day:"numeric",month:"short"})=>new Date(t).toLocaleDateString("en-GB",o), clockAt=t=>new Date(t).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
function home(){
  if(GUEST){ const any=S.games.length||S.players.length,t=+localStorage.getItem(KEY+".made"); return `<div class="home"><img class="logo" src="logo.webp" width="960" height="630" alt=""><h1>Phase <span>10</span> Scorer</h1></div>
    <p class="dim" style="text-align:center;margin:-10px 0 18px">${any?`View only${t?`. Scores of ${longDay(t)}, ${clockAt(t)}`:""}`:LINKBAD?"This link isn't complete, so the scores can't be shown. Ask for a new one.":pullMsg||"View only. Tap the link you were sent to see the scores."}</p>${any&&pullMsg?`<p class="bad sm" style="text-align:center;margin:-10px 0 18px">${pullMsg}</p>`:""}${any&&LINKBAD?`<p class="bad sm" style="text-align:center;margin:-10px 0 18px">The last link you tapped isn't complete. These are the scores from before.</p>`:""}
    ${playingNow()}${PLAY?live().length?"":done().map(g=>`<button class="btn pri" data-a="open" data-v="${g.id}">See the result</button>`).join(""):topThree()}${any?`<button class="btn ghost" style="margin-top:34px" data-a="forget">Remove from this phone</button>`:""}${tabs()}`; }
  const last=done().find(g=>!g.hidden);   // a deleted game leaves home, but stays in history and stats
  return `<div class="home"><div class="row" style="justify-content:flex-end;height:0"><button class="ib" style="margin-top:44px;position:relative;z-index:1" data-a="sheet" data-v="menu" aria-label="Settings and backup">${MORE}</button></div><img class="logo" src="logo.webp" width="960" height="630" alt=""><h1>Phase <span>10</span> Scorer</h1></div>
  ${STORE_OK?"":`<p class="bad" style="margin-bottom:14px">This browser is blocking saved data, so games will be lost when you close it.</p>`}
  <button class="btn pri" data-a="new">New game</button>
  ${live().map(g=>`<button class="btn" data-a="resume" data-v="${g.id}">Continue round ${g.rounds.length+1}<span class="dim sm cut" style="font-weight:500">${esc(names(g.players.map(p=>p.name)))}</span></button>`).join("")}
  ${topThree()}${last?`<div style="margin-top:22px"><button class="btn" data-a="open" data-v="${last.id}">See the last game</button><button class="btn" data-a="again" data-v="${last.id}">Play again, same players</button></div>`:""}${tabs()}`;
}
// Home: the all-time top 3 on a gold, silver and bronze podium (just the place: wins and win rates are on Players), with one true line about the fight for first place
const CROWN='<svg class="crown" viewBox="0 0 24 16" width="34" height="23" aria-hidden="true"><path d="M2 15 1 3l6 5 5-7 5 7 6-5-1 12z" fill="#ffc62e"/></svg>';
const face=(p,c="")=>p.photo?`<img class="face ${c}" src="${p.photo}" alt="">`:`<span class="face ${c}" aria-hidden="true">${esc([...p.name][0].toUpperCase())}</span>`;
// Photos beside names in a list. As soon as one player there has a photo, the others get a circle with their first letter, so the names line up. No photos: no circles
const facer=l=>{ const m=l.map(p=>S.players.find(q=>q.id===p.id)||p),on=m.some(p=>p.photo); return (i,c="")=>on?face(m[i],c):""; };
// The round photo button: tap to add a photo, or to change it. Always there on Players and on the score cards. A name removed from Players only gets its letter
const camera=q=>{ const p=S.players.find(x=>x.id===q.id); return p&&GUEST?`<span class="cam">${face(p)}</span>`:p?`<button class="cam" data-a="photo" data-v="${p.id}" aria-label="${p.photo?"Change the photo of":"Add a photo of"} ${esc(p.name)}">${p.photo?face(p):`<span class="face">${CAM}</span>`}</button>`:face(q); };
function topThree(){
  const all=played(),l=all.filter(x=>x.n).sort((a,b)=>a.rk-b.rk||az(a.p,b.p)),t=l.slice(0,3); if(t.length<2) return "";
  const T=titles(all),slot=(x,i)=>`<div class="pc${i?"":" win"}" style="--c:${["#e0a81c","#b4bccf","#c9824d"][i]};--d:${(2-i)*120}ms">${i?"":CROWN}${face(x.p)}<b class="cut">${esc(x.p.name)}</b><span class="ti">${T.get(x.p.id)[0]}</span><div class="pbk" style="height:${[96,72,56][i]}px"><span>${nthUp(x.rk)}</span></div></div>`;
  return `<h2 class="hofh">All-Time Top ${t.length}</h2><div class="pod hof">${(t[2]?[1,0,2]:[1,0]).map(i=>slot(t[i],i)).join("")}</div><p class="race">${race(l)}</p>`;
}
function race(l){ const [a,b]=l,A=esc(a.p.name),B=esc(b.p.name); if(a.rk===b.rk) return `${A} and ${B} share the top spot. Awkward.`;
  const gs=done(); let n=0; for(const g of gs){ if(played(g).some(x=>x.p.id===a.p.id&&x.rk===1)) n++; else break; }
  return `${n===gs.length?(n===1?`${A} is the first number 1 ever.`:`${A} has never left the top spot. ${n} games and counting.`):n===1?`${A} just stole the top spot.`:`${A} has been number 1 for ${n} games in a row.`} ${a.w>b.w?`${B} needs ${plural(a.w-b.w,"more win")} to catch up.`:`${B} has just as many wins. Watch out.`}`; }
// End of the game: what it did to everyone's place in the Players ranking, and the title they carry now
function reveal(g){ const now=played(g),T=titles(now),old=titles(played(g,true)); return g.players.map(p=>{ const x=now.find(y=>y.p.id===p.id); if(!x||!x.n) return null; const t=T.get(p.id)[0],was=old.get(p.id)[0];
  return {mv:x.mv,s:!x.on?`First time ranked, now Rank ${x.rk}`:x.mv>0?`Ranked up, now Rank ${x.rk}`:x.mv<0?`Ranked down, now Rank ${x.rk}`:`Still Rank ${x.rk}`,c:x.on?LEVEL.indexOf(cls(x))-LEVEL.indexOf(cls({n:x.on,w:x.ow})):0,k:CLASS[cls(x)][1],l:was===t?"Keeps the title":"New title",t,was:was===t?"":was}; }); }
const classMove=v=>v.c>0?`Moved up to ${v.k}`:`Dropped to ${v.k}`;
function standRows(g,fun,rv){
  const st=replay(g),r=ranks(st);
  const F=facer(g.players); return r.order.map(i=>{const p=g.players[i];return `<div class="st"><span class="r">${r.rank[i]}</span>${F(i)}<div class="grow"><div class="row"><b class="grow cut" style="font-size:18px">${esc(p.name)}</b><b>${st.tot[i]}</b></div>${fun?`<b class="sm" style="display:block;margin-top:2px">${fun[i].t}</b><span class="dim sm" style="display:block">${fun[i].c}</span>`:""}${rv&&rv[i]?`<span class="rv sm"><span class="${rv[i].mv>0?"up":rv[i].mv<0?"dn":""}"><b>${rv[i].s}</b>${arrow(rv[i].mv)}</span>${rv[i].c?`<span class="${rv[i].c>0?"up":"dn"}"><b>${classMove(rv[i])}</b></span>`:""}${rv[i].was?`<span class="dim">Old title: ${rv[i].was}</span>`:""}<span>${rv[i].l}: <b class="ti">${rv[i].t}</b></span></span>`:""}<span class="dim sm">${st.ph[i]} of 10 phases${p.join?`, joined round ${p.join.k+1} at ${clockAt(p.join.t)} on Phase ${p.join.ph}${p.join.pts?` with ${p.join.pts} points`:""}`:""}</span>${steps(st.ph[i],p.pl)}</div></div>`}).join("");
}
// Every finished game, newest first, under a month heading: the day, start and end time, length, rounds, mode and
// winning score. Games deleted from the home screen stay here (only "Delete forever" removes them).
function historyTab(){
  const a=done(); const add=`<button class="btn" style="margin-top:22px" data-a="sheet" data-v="past">Add games from text</button>`; if(!a.length) return `<h1>History</h1><p class="dim">Finished games will appear here.</p>${add}${tabs()}`;
  let out="",mo="";
  a.forEach(g=>{ const m=day(g.start,{month:"long",year:"numeric"}),st=replay(g),w=winners(g),end=g.endAt||g.start+g.off+elapsed(g);
    if(m!==mo){ out+=`${mo?"</div>":""}<h2 class="mo">${m}</h2><div class="rows">`; mo=m; }
    out+=`<div class="hg"><button class="grow" data-a="open" data-v="${g.id}"><b class="cut" style="display:block">${esc(names(w.map(i=>g.players[i].name)))} ${w.length>1?"tied":"won"}</b>
      <span class="dim sm" style="display:block">${day(g.start,{weekday:"short",day:"numeric",month:"short"})}${g.nt?"":`, ${clockAt(g.start)} to ${clockAt(end)}, ${hms(elapsed(g))}`}</span>
      <span class="dim sm" style="display:block">${MODES[g.mode][0]}, ${plural(g.rounds.length,"round")}, winning score ${st.tot[w[0]]}</span>
      <span class="dim sm cut" style="display:block">${esc(g.players.map(p=>p.name).join(", "))}</span></button><button class="ib lk" data-a="astext" data-v="${g.id}" aria-label="Share this game as text">${SHARE}</button><button class="ib lk" data-a="lock" data-v="${g.id}" aria-pressed="${!!g.lock}" aria-label="${g.lock?"Locked. Unlock this game":"Lock this game"}">${g.lock?LOCKED:UNLOCKED}</button>${g.lock?"":`<button class="ib bad" data-a="delg" data-v="${g.id}" aria-label="Delete this game">${TRASH}</button>`}</div>`; });
  return `<h1>History</h1><p class="dim sm">${plural(a.length,"finished game")}. Tap one to see every round.${GUEST?"":" A locked game can't be deleted."}</p>${out}</div>${add}${tabs()}`;
}
// Stats over every finished game (deleted-from-home games included), with date and mode filters. One card a player:
// wins, win rate, average score, average phases, best (lowest) score, games, and a phase breakdown:
// success rate = how often they made that phase in a round they spent on it (Classic games only),
// average points = what they scored in rounds spent on that phase.
function stats(){
  const f=U.sf??={when:"all",mode:"all",pb:"rate",open:{}};
  if(!done().length) return `<h1>Stats</h1><p class="dim">Finish a game to see averages, best scores and who wins most.</p>${tabs()}`;
  const now=new Date(),from={all:0,month:new Date(now.getFullYear(),now.getMonth(),1).getTime(),year:new Date(now.getFullYear(),0,1).getTime()}[f.when];
  const a=done().filter(g=>g.start>=from&&(f.mode==="all"||g.mode===f.mode));
  const chips=(k,o)=>`<div class="chips" style="margin-top:8px">${o.map(([v,t])=>`<button data-a="sf" data-v="${k}:${v}" aria-pressed="${f[k]===v}">${t}</button>`).join("")}</div>`;
  const filt=chips("when",[["all","All dates"],["month","This month"],["year","This year"]])+chips("mode",[["all","All modes"],["classic","Classic"],["shared","Everyone moves up"]]);
  if(!a.length) return `<h1>Stats</h1>${filt}<p class="dim" style="margin-top:20px">No finished games match these filters.</p>${tabs()}`;
  const P={}; let all=[],best=null,ms=0,mn=0;
  a.forEach(g=>{const st=replay(g),R=ranks(st).rank,w=winners(g);if(!g.nt){ ms+=elapsed(g); mn++; } g.players.forEach((p,i)=>{
    const q=P[p.id]??={id:p.id,name:p.name,pl:p.pl,n:0,w:0,pos:0,rn:0,rw:0,ph:0,pts:0,best:null,att:Array(10).fill(0),made:Array(10).fill(0),on:Array(10).fill(0),sum:Array(10).fill(0)};
    q.n++; q.pos+=R[i]; q.ph+=st.ph[i]; q.pts+=st.tot[i]; all.push(st.tot[i]); q.best=q.best==null?st.tot[i]:Math.min(q.best,st.tot[i]);
    if(w.includes(i)){q.w++; if(!best||st.tot[i]<best.v) best={v:st.tot[i],name:p.name};}
    g.rounds.forEach((r,k)=>{const e=r[i],ph=st.hist[k].ph[i]; if(e){ q.rn++; if(e.pts===0) q.rw++; } if(!e||ph>=10) return; q.on[ph]++; q.sum[ph]+=e.pts;
      if(g.mode==="classic"){ q.att[ph]++; if(st.hist[k+1].ph[i]>ph) q.made[ph]++; }});});});
  const L=Object.values(P).sort((x,y)=>y.w-x.w||y.w/y.n-x.w/x.n||x.pos/x.n-y.pos/y.n||x.pts/x.n-y.pts/y.n);
  const FC=facer(L),card=(p,k)=>{ const open=f.open[p.id],mx=Math.max(1,...p.sum.map((s,j)=>p.on[j]?s/p.on[j]:0));
    const kv=(t,v)=>`<span><small>${t}</small><b>${v}</b></span>`;
    const bars=Array.from({length:10},(_,j)=>{ const rate=f.pb==="rate",has=rate?p.att[j]:p.on[j],v=!has?null:rate?Math.round(100*p.made[j]/p.att[j]):Math.round(p.sum[j]/p.on[j]);
      return `<div class="pb"><span class="dim">Phase ${j+1}</span><div class="trk"><i style="width:${v==null?0:rate?v:100*v/mx}%;background:${COL[p.pl]}"></i></div><b>${v==null?"–":rate?v+"%":v}</b></div>`; }).join("");
    return `<div class="card"><div class="row">${FC(k)}<b class="grow cut" style="font-size:21px">${esc(p.name)}</b><span class="dim sm">${nth(k+1)}</span></div>${steps(Math.round(p.ph/p.n),p.pl)}
      <div class="kv">${kv("Games won",`${p.w} of ${p.n}`)}${kv("Game win rate",Math.round(100*p.w/p.n)+"%")}${kv("Rounds won",`${p.rw} of ${p.rn}`)}${kv("Round win rate",p.rn?Math.round(100*p.rw/p.rn)+"%":"–")}${kv("Average score",Math.round(p.pts/p.n))}${kv("Average phases",(p.ph/p.n).toFixed(p.ph%p.n?1:0))}${kv("Best score",p.best)}${kv("Games played",p.n)}</div>
      <button class="pbh" data-a="pbo" data-v="${p.id}" aria-expanded="${!!open}"><span>Phase breakdown</span><span>${open?"Hide":"Show"}</span></button>
      ${open?`${chips("pb",[["rate","Success rate"],["pts","Average points"]])}<p class="dim sm" style="margin:8px 0 4px">${f.pb==="rate"?"How often the phase was made in a round spent on it. Classic games only.":"Points scored in rounds spent on that phase. Lower is better."}</p>${bars}`:""}</div>`; };
  return `<h1>Stats</h1>${filt}<div class="facts dim sm"><span><b>${a.length}</b>${a.length===1?"game":"games"}</span><span><b>${Math.round(all.reduce((x,y)=>x+y,0)/all.length)}</b>average score</span>${mn?`<span><b>${hms(ms/mn)}</b>average game</span>`:""}</div>
  ${best?`<p class="dim">Best winning score: <b style="color:var(--ink)">${best.v}</b> by ${esc(best.name)}</p>`:""}
  <h2>Players</h2>${L.map(card).join("")}${tabs()}`;
}

// ───────── New game (one screen) ─────────
const free=(used,want)=>!used.includes(want)?want:[0,1,2,3,4,5,6,7].find(i=>!used.includes(i))??want;
// ───────── Players: everyone who has ever been added ─────────
// rn / rw = rounds played and won (0 points = won the round) in finished games, shown as the big %. lg = the same for the last finished game only. Rank and class use whole games.
// n = finished games, w = wins, last / first = newest and oldest game, live = in a game right now, rk = place by wins, then win rate, then average finishing place (pos), then average points (pts). opos / opts = the same before the last finished game
const az=(a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:"base",numeric:true});
// upto = the ranking as it was right after that game; without = right before it. Neither: as it is now
const nthUp=n=>nth(n).replace(/\D+/,"<sup>$&</sup>");   // 1st with a small raised st
function played(upto,without){ const gs=upto?S.games.filter(x=>x.start<upto.start||(x===upto&&!without)):S.games, m=new Map(S.players.map(p=>[p.id,{p,n:0,w:0,last:0,first:0,live:false,champ:false,tail:false,on:0,ow:0,mv:0,zero:0,big:0,aw:0,rn:0,rw:0,pos:0,pts:0,opos:0,opts:0}])), fin1=byDate(gs.filter(finished))[0];
  gs.forEach(g=>{ const f=finished(g),st=f?replay(g):null,R=f?ranks(st).rank:[],w=R.map((r,i)=>r===1?i:-1),o=g===fin1?{rank:R}:null,low=o&&Math.max(...o.rank); g.players.forEach((q,i)=>{ const x=m.get(q.id); if(!x) return; if(f){ x.n++; x.pos+=R[i]; x.pts+=st.tot[i]; if(w.includes(i)) x.w++; if(g!==fin1){ x.on++; x.opos+=R[i]; x.opts+=st.tot[i]; if(w.includes(i)) x.ow++; } } else x.live=true;
    if(f&&(!x.lg||g.start>=x.lg.t)){ const e=g.rounds.map(q=>q[i]).filter(Boolean); x.lg={t:g.start,n:e.length,w:e.filter(y=>y.pts===0).length}; }
    g.rounds.forEach(q=>{ const e=q[i]; if(e){ if(f){ x.rn++; if(e.pts===0) x.rw++; } if(e.pts===0) x.zero++; x.big=Math.max(x.big,e.pts); x.aw+=awUsed(e); } }); x.last=Math.max(x.last,g.start); x.first=x.first?Math.min(x.first,g.start):g.start; if(o){ x.champ=w.includes(i); x.tail=!x.champ&&o.rank[i]===low; } }); });
  const l=[...m.values()],r=l.filter(x=>x.n),better=(a,b)=>(b.w-a.w||b.w/b.n-a.w/a.n||a.pos/a.n-b.pos/b.n||a.pts/a.n-b.pts/b.n)<0; r.forEach(x=>x.rk=1+r.filter(y=>better(y,x)).length);
  // mv = places gained or lost because of the last finished game, among everyone who had already finished one before it
  if(upto) l.forEach(x=>x.then=true);
  const o=r.filter(x=>x.on),was=x=>({w:x.ow,n:x.on,pos:x.opos,pts:x.opts}); o.forEach(x=>x.mv=o.filter(y=>better(was(y),was(x))).length-o.filter(y=>better(y,x)).length); return l; }
const daysAgo=t=>Math.round((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/864e5);
const ago=t=>{ const d=daysAgo(t); return d<1?"today":d===1?"yesterday":d<31?d+" days ago":day(t,{day:"numeric",month:"short",year:"numeric"}); };
// Classes, from finished games only: Newbie (none yet), Noob (no wins or under 15%), Pro (3+ games and 40% or more), Intermediate (the rest)
const CLASS={pro:["Pros","Pro","Wins 40% of games or more, 3 games at least"],mid:["Intermediate","Intermediate","Wins a game now and then"],noob:["Noobs","Noob","No game wins yet, or hardly any"],newbie:["Newbies","Newbie","No finished game yet"]}, LEVEL=["newbie","noob","mid","pro"];
const cls=x=>!x.n?"newbie":!x.w||x.w/x.n<.15?"noob":x.n>=3&&x.w/x.n>=.4?"pro":"mid";
// Funny titles. King or Queen is picked by the user, never guessed from a name; without a pick a Pro is a Ruler and a Noob a Boss. Intermediate is always a Boss
const crown=(c,t)=>c==="mid"?"Boss":t==="k"?"King":t==="q"?"Queen":c==="pro"?"Ruler":"Boss";
function fame(x,l){ const c=cls(x),K=crown(c,x.p.t),top=k=>x[k]>0&&l.every(y=>y===x||y[k]<x[k]),away=x.last&&!x.then?daysAgo(x.last):0,f=[],add=(...a)=>a.forEach(y=>f.push([K+" of "+y[0],y[1]]));
  const all=XT[c].map(y=>[y[0][0]==="="?y[0].slice(1):K+" of "+y[0],y[1]]); if(!x.n) return {all,facts:f};
  // facts = titles that are only given when they really happened
  if(away>30) add(["Ghosting",`Vanished ${away} days ago. Read, no reply.`],["Excuses",`Not seen for ${away} days. Send snacks.`],["Maybe Next Week",`It has been ${away} days.`]);
  if(x.champ) add(["the Last Game","Won it. Won't stop mentioning it."],["Fresh Victory","Won the last game. We've all heard."]);
  if(x.rk===1&&x.w>1) add(["the Ranking",`Rank 1 with ${x.w} wins.`]);
  if(x.n===1&&x.w) add(["Beginner's Luck","One game, one win. Retire now."],["First Impressions","Won their very first game."]);
  if(top("zero")) add(["Quick Exits",`Went out ${plural(x.zero,"time")}. Gone before you blink.`],["Empty Hands",`${plural(x.zero,"round")} with 0 points.`]);
  if(top("big")&&x.big>=50) add(["Heavy Hands",`Once got caught with ${x.big} points.`],["Card Hoarding",`${x.big} points in one round. A record.`]);
  if(top("aw")) add(["Stealing",`Used ${plural(x.aw,"steal")}. No discard is safe.`]);
  if(top("n")&&x.n>2) add(["Showing Up",`${x.n} games. Never misses a night.`]);
  if(x.tail) add(["Revenge","Last in the last game. Plotting something."],["the Basement","Last in the last game. Nice and quiet there."]);
  if(!x.w&&x.n>1) f.push(["Professional Noob",`${x.n} games of experience. Zero wins.`]);
  return {all,facts:f}; }
// Each finished game moves a player on to another title; about one in three is a fact. Nobody shares a title. Oldest players choose first, so a new name never changes theirs
function titles(l){ const used=new Set(),m=new Map(); [...l].sort((a,b)=>a.p.id<b.p.id?-1:1).forEach(x=>{ const {all,facts}=fame(x,l),h=[...x.p.id].reduce((s,c)=>(s*31+c.charCodeAt(0))>>>0,7)%9973+x.n;
    const q=all.map((_,k)=>all[(h+k*7)%all.length]),f=facts.map((_,k)=>facts[(h+k)%facts.length]),o=h%3===0?[...f,...q]:q,t=o.find(y=>!used.has(y[0]))||o[0]; used.add(t[0]); m.set(x.p.id,t); }); return m; }
// Joined = the day the name was added (a player's id starts with that moment, see uid), or their first game if that was earlier. 0 = not known
const joinT=x=>{ const t=parseInt(x.p.id.slice(0,-5),36),a=t>17e11&&t<=Date.now()?t:0; return a&&x.first?Math.min(a,x.first):a||x.first; };
// The year only shows when it is not this year
const joined=t=>day(t,{day:"numeric",month:"short",...(new Date(t).getFullYear()===new Date().getFullYear()?{}:{year:"numeric"})});
const longDay=t=>day(t,{day:"numeric",month:"short",year:"numeric"});
const SHARE=svg("M12 15V3.500M8 7l4-4 4 4M6 11.500V20h12v-8.500");
const LOCKED=svg("M6 11h12v9H6zM8.5 11V8a3.500 3.500 0 0 1 7 0v3"), UNLOCKED=svg("M6 11h12v9H6zM8.5 11V7a3.500 3.500 0 0 1 6.800-1.200");
const CAM=svg("M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z");
const TRASH=svg("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5");
// In each class: highest % of rounds won first, then the better rank, then A to Z
const byRate=l=>{ const rate=x=>x.rn?x.rw/x.rn:-1,c=x=>-LEVEL.indexOf(cls(x)); return l.sort((a,b)=>c(a)-c(b)||rate(b)-rate(a)||(a.rk||0)-(b.rk||0)||az(a.p,b.p)); };
function players(){ const l=byRate(played()),T=titles(l);
  return `<div class="row"><h1 class="grow">Players</h1>${l.length?`<button class="shb" data-a="pshare">${SHARE}Share</button>`:""}</div><p class="dim sm" style="margin-bottom:6px">${GUEST?(l.length?"":"No names yet. Open a file on Home first."):l.length?"Swipe a name left to remove it, or tap or hold it.":"No names yet. Add your friends here, then just tap their names in a new game."}</p>
  ${["pro","mid","noob","newbie"].map(k=>{ const v=l.filter(x=>cls(x)===k); return v.length?`<h2 class="cl ${k}">${CLASS[k][0]} <span>${v.length}</span></h2><p class="dim sm">${CLASS[k][2]}</p><div class="rows ppl">${v.map(x=>{ const [t,c]=T.get(x.p.id); const o=U.bin===x.p.id; return `<div><span class="del bad" aria-hidden="true">${TRASH}</span>${camera(x.p)}<${GUEST?"div":"button"} class="${GUEST?"pn look":"pn"}" ${GUEST?"":`data-a="bin" data-v="${x.p.id}" aria-expanded="${o}"`}><span class="grow"><span class="nl"><b class="cut">${esc(x.p.name)}</b>${joinT(x)?`<small class="dim">joined ${joined(joinT(x))}</small>`:""}</span><b class="ti">${t}</b><span style="display:block">${c}</span><span class="dim cut" style="font-size:12px">${x.n?`${nth(x.rk)}${arrow(x.mv)}, won ${x.w} of ${plural(x.n,"game")}`:x.live?"playing now":"not played yet"}</span></span>${x.rn&&!o?`<span class="wr"><b>${Math.round(x.rw/x.rn*100)}%</b><span class="dim wt">${x.rw} of ${x.rn} rounds won</span><span class="dim wt lg1">last game, ${ago(x.lg.t)}</span><span>${x.lg.w} won, ${x.lg.n-x.lg.w} lost</span>${x.live?`<span class="dim wt">playing now</span>`:""}</span>`:""}</${GUEST?"div":"button"}>${o?`<button class="ib bad" data-a="delp" data-v="${x.p.id}" aria-label="Remove ${esc(x.p.name)}">${TRASH}</button>`:""}</div>`; }).join("")}</div>`:""; }).join("")}
  <button class="btn" style="margin-top:18px" data-a="sheet" data-v="player">Add a name</button>${tabs()}`; }
// Saved names that aren't in this game yet, as buttons to tap
const nameChips=(l,act,on)=>l.length?`<div class="chips names">${l.map(p=>`<button data-a="${act}" data-v="${p.id}" aria-pressed="${on===p.name}">${esc(p.name)}</button>`).join("")}</div>`:"";
const saved=skip=>S.players.filter(p=>!skip.includes(p.id)).sort(az);
const before=()=>{ const c=nameChips(saved(U.setup.sel),"addp"); return c?`<p class="lab" style="margin-top:8px">Played before? Tap the name</p>${c}<p class="lab">Or type a new name</p>`:""; };
// Only tonight's players are listed on New game; everyone else waits in the pop-up and the Players tab
const listed=()=>S.players.filter(p=>U.setup.show.includes(p.id)||U.setup.sel.includes(p.id));

// Seats follow the list from top to bottom; drag the handle to change them
const seat=id=>S.players.findIndex(p=>p.id===id), GRIP=svg("M5 8h14M5 12h14M5 16h14");
function setup(){
  const u=U.setup,s=u.sel.sort((a,b)=>seat(a)-seat(b)),nm=id=>esc(S.players.find(p=>p.id===id).name);
  return `<div class="head"><button class="ib" data-a="tab" data-v="home" aria-label="Back">${BACK}</button><h1>New game</h1><span class="ib"></span></div>
  <h2 style="margin-top:18px">Who's playing?</h2>${listed().length>1?`<p class="dim sm">Drag the lines to change the seat order.</p>`:""}<div class="rows" id="seats">${listed().map((p,i)=>{const k=s.indexOf(p.id);return `<div style="gap:4px"><button class="grip" data-id="${p.id}" aria-label="Move ${esc(p.name)}. Drag, or use the up and down arrow keys">${GRIP}</button>${camera(p)}<button class="pick" data-a="pick" data-v="${p.id}" aria-pressed="${k>=0}"><span class="grow cut">${esc(p.name)}</span><b>${k>=0?k+1:""}</b></button><button class="ib dim" data-a="editp" data-v="${p.id}" aria-label="Edit ${esc(p.name)}">${PEN}</button><button class="ib bad" data-a="offlist" data-v="${p.id}" aria-label="Take ${esc(p.name)} off this game">${TRASH}</button></div>`}).join("")}</div>
  <div class="chips" style="margin-top:14px"><button data-a="sheet" data-v="player">Add a player</button>${S.players.length?`<button data-a="sheet" data-v="people">Edit players</button>`:""}</div>
  ${s.length>1?`<h2>Who deals first?</h2><div class="chips">${s.map(id=>`<button class="dl" data-a="first" data-v="${id}" aria-pressed="${u.track&&u.first===id}">${nm(id)}</button>`).join("")}<button class="nt" data-a="first" data-v="" aria-pressed="${!u.track}">Don't track</button></div>${u.track?`<p class="dim sm" style="margin-top:10px">After that, whoever scores the most points in a round deals the next one.</p>`:""}`:""}
  <h2>Rules</h2><button class="btn" style="text-align:left;background:var(--s1);font-weight:600" data-a="more" aria-expanded="${!!u.more}">${MODES[u.mode][0]}, ${{std:"standard",mix:"shuffled",own:"custom"}[u.set]} phases<span class="dim" style="float:right">${u.more?"Hide":"Change"}</span></button>
  ${u.more?`<div class="opt">${Object.entries(MODES).map(([k,m])=>`<button data-a="mode" data-v="${k}" aria-pressed="${u.mode===k}"><b>${m[0]}</b><br><span>${m[1]}</span></button>`).join("")}</div>
  <div class="chips" style="margin:16px 0 6px">${[["std","Standard"],["mix","Shuffled"],["own","Custom"]].map(x=>`<button data-a="set" data-v="${x[0]}" aria-pressed="${u.set===x[0]}">${x[1]}</button>`).join("")}</div>
  <div class="rows">${u.phases.map((p,i)=>`<div style="min-height:46px"><b style="width:24px">${i+1}</b>${u.set==="own"?`<input class="txt" maxlength="60" data-ph="${i}" aria-label="Phase ${i+1}" value="${esc(p)}">`:`<span>${esc(p)}</span>`}</div>`).join("")}</div>`:""}
  <div class="bar"><button class="btn pri ${s.length<2?"wait":""}" data-a="start">${s.length<2?"Choose at least 2 players":`Start with ${s.length} players`}</button></div>`;
}

// ───────── The line-up: before every new game, who is playing with all-time rank, title and win rate. Always fits on the screen: more players = smaller rows. The game (and its clock) starts at "Let's play" ─────────
function lineup(){
  const {ps}=U.intro,all=played(),T=titles(all),l=ps.map(q=>all.find(x=>x.p.id===q.id)||{p:q,n:0}).sort((a,b)=>(a.n?a.rk:99)-(b.n?b.rk:99)||az(a.p,b.p)),n=l.length,top=l.filter(x=>x.n&&x.w&&x.rk===l[0].rk);
  const say=!l.some(x=>x.n)?"First game for everyone. No pressure.":top.length===1?`${esc(top[0].p.name)} is the one to beat.`:top.length?`${esc(names(top.map(x=>x.p.name)))} share the top spot.`:"Nobody here has won yet. Who's first?";
  return `<div class="head"><button class="ib" data-a="unline" aria-label="Back">${BACK}</button><h1>The line-up</h1><span class="ib"></span></div>
  <div class="lu ${n>9?"xs":n>6?"s":""}"><p class="dim sm">${say}</p><div class="lul">${l.map((x,i)=>{ const [t,c]=T.get(x.p.id)||["Back Again",""]; return `<div style="--d:${i*60}ms"><b class="lur r${x.n&&x.rk<4?x.rk:0}">${x.n?nth(x.rk):"New"}</b>${face(x.p)}<span class="grow"><b class="cut">${esc(x.p.name)}</b><span class="ti cut">${t}</span><span class="dim cut luc">${c}</span></span><span class="luw">${x.rn?`<b>${Math.round(x.rw/x.rn*100)}%</b><span class="dim">win rate</span>`:`<span class="dim">first game</span>`}</span></div>`; }).join("")}</div></div>
  <div class="bar"><button class="btn pri" data-a="letsgo">Let's play</button></div>`;
}

// ───────── Game screen: scores are entered right on the list ─────────
// One blank score is fine: that player went out (0 points, phase made). Two or more blanks can't be saved.
const blanks=()=>draft().map((e,i)=>e&&e.pts==null?i:-1).filter(i=>i>=0);
const outBlank=()=>{const b=blanks();return b.length===1&&!draft().some(e=>e&&e.pts===0)?b[0]:-1;};
// 50+ with neither button picked: the score can't tell, so the round waits for ✓ or ✗
const undecided=()=>{const g=G(),st=replay(g,roundIx());return g.mode==="classic"?draft().map((e,i)=>e&&e.pts!=null&&e.pts>=50&&!e.done&&!e.man&&!fin(g,st,i)?i:-1).filter(i=>i>=0):[];};
// A round only ends when someone goes out, so a new round needs one 0 (or the one blank = went out)
const noOut=()=>!U.edit&&outBlank()<0&&!draft().some(e=>e&&e.pts===0);
// Every card is worth 5, 10, 15 or 25, so a score always ends in 0 or 5
const odd=()=>draft().map((e,i)=>e&&e.pts!=null&&e.pts%5?i:-1).filter(i=>i>=0);
// …and only ONE player can go out
const zeros=()=>U.edit?[]:draft().map((e,i)=>e&&e.pts===0?i:-1).filter(i=>i>=0);
const footText=()=>{const b=blanks(),o=outBlank(),go=U.edit?"Save correction":`Finish round ${roundIx()+1}`,m=o<0?b.length:0,u=m?[]:undecided(),z=!m&&!u.length&&noOut(),zz=zeros().length>1;
  const od=odd(); if(od.length) return [1,`Scores end in 0 or 5: ${names(od.map(i=>G().players[i].name))}`];
  return [m||u.length||z||zz,zz?"Only one player can have 0":m?`${plural(m,"score")} left`:u.length?`Mark ${names(u.map(i=>G().players[i].name))}`:z?"Who went out? Give them 0":o>=0?`${go}, ${G().players[o].name} went out`:go];};
const fin=(g,st,i)=>g.mode==="classic"&&st.ph[i]===10;
const missed=e=>!!e&&!e.done&&!!e.man;
const pp=(i,e,ph)=>`<div class="pp"><button class="mk" id="d${i}" data-a="mk" data-v="${i},1" aria-pressed="${e.done}" aria-label="Phase ${ph} made">✓ Phase ${ph}</button><button class="mx" id="x${i}" data-a="mk" data-v="${i},0" aria-pressed="${missed(e)}" aria-label="Phase ${ph} missed">✗</button></div>`;
// House rule: two steals per player per round (once called AW, so still "aw" in the code and in saved games). Each is a glowing orb, a used one goes dark; tapping it again takes it back
const awUsed=e=>e&&e.aw?(e.aw===3?2:1):0, awText=e=>["2 steals left","1 steal left","No steals left"][awUsed(e)];
const awRow=(i,e,name,bar)=>`<div class="awr" id="aw${i}"><div class="grow">${bar}<span class="awt sm" role="status">${awText(e)}</span></div>${[1,2].map(b=>`<button class="awc" data-a="aw" data-v="${i},${b}" aria-pressed="${!!((e.aw||0)&b)}" aria-label="${esc(name)}, steal ${b} used"><span></span></button>`).join("")}</div>`;
function game(){
  const g=G(),k=roundIx(),st=replay(g,k),rk=ranked(st,k),d=draft(),D=g.track?dealer(g,k):-1,[m,ft]=footText();
  return `<div class="head">${U.edit?`<button class="ib" data-a="editoff" aria-label="Stop correcting">${X_}</button>`:`<button class="ib" data-a="tab" data-v="home" aria-label="Save and go home">${BACK}</button>`}<div>${U.edit?"Correct round":"Round"} ${k+1}${U.edit?"":`<br><button id="clock" data-a="pause" aria-label="Game time, tap to pause or continue">${clockText(g)}</button>`}</div>${U.edit?`<span class="ib"></span>`:`<button class="ib" data-a="sheet" data-v="opts" aria-label="Game options">${MORE}</button>`}</div>
  ${U.edit?"":liveStrip(g,k)}
  ${g.players.map((p,i)=>{const e=d[i],ph=Math.min(10,st.ph[i]+1); if(!e) return U.edit?"":`<div class="pl"><div class="nm">${esc(p.name)}</div><span class="dim sm">Joins in round ${p.join.k+1}</span></div>`;
   return `<div class="pl" style="--c:${COL[p.pl]}"><div class="top"><div class="grow"><div class="who">${camera(p)}<span class="nm cut">${esc(p.name)}</span></div><div class="row" style="gap:2px 8px;flex-wrap:wrap"><b style="white-space:nowrap">${fin(g,st,i)?"Phase 10 done":`Phase ${ph}`}</b>${D===i?`<span class="tag">Dealer</span>`:""}</div><div class="dim sm">${fin(g,st,i)?"Go out to win":esc(g.phases[ph-1])}</div><div class="dim sm">${plural(st.tot[i],"point")}${U.edit||!rk[i]?"":`, <span style="white-space:nowrap">${rankText(rk[i])}</span>`}</div></div>
   <div class="ctl">${g.mode==="shared"?"":fin(g,st,i)?`<div class="fin">All 10 phases done</div>`:pp(i,e,ph)}<div class="step"><button data-a="nud" data-v="${i},-5" aria-label="${esc(p.name)}, minus 5">−</button><input id="s${i}" class="${e.pts%5?"odd":""}" data-pts="${i}" inputmode="numeric" maxlength="3" autocomplete="off" placeholder="–" aria-label="Points for ${esc(p.name)}" value="${e.pts??""}"><button data-a="nud" data-v="${i},5" aria-label="${esc(p.name)}, plus 5">+</button></div></div></div>${awRow(i,e,p.name,steps(st.ph[i],p.pl))}</div>`}).join("")}
  ${U.edit?"":`<button class="btn ghost" style="margin-top:18px" data-a="sheet" data-v="join">Add a player</button><button class="btn ghost" data-a="livelink">Share the live link</button>`}
  <div class="bar"><button id="foot" class="btn pri ${m?"wait":""}" data-a="submit">${ft}</button></div>`;
}
// Refresh one row in place, so the keyboard and scroll position stay put
function patch(i,typing){
  const e=draft()[i],b=$("#d"+i),[m,ft]=footText(); if(!typing) $("#s"+i).value=e.pts??""; $("#s"+i).classList.toggle("odd",!!(e.pts%5)); if(b){ b.setAttribute("aria-pressed",e.done); $("#x"+i).setAttribute("aria-pressed",missed(e)); }
  $("#foot").textContent=ft; $("#foot").classList.toggle("wait",!!m); save();
}
// 0 points means the hand is empty, so the phase counts as done by itself
// Under 50 = phase made for sure: a player who never laid down still holds 10 cards, and 10 cards are worth at least 50.
// 50 or more can't be told apart, so it waits for a tap. A tap always wins over the automatic tick.
function setPts(e,v){ e.pts=v==null?null:Math.max(0,Math.min(999,v)); if(e.pts!=null&&e.pts<50){ if(!e.done&&(!e.man||e.pts===0)) e.done=e.auto=true; } else if(e.auto) e.done=e.auto=false; }

// ───────── Results ─────────
const CX={l:34,r:320,t:14,b:206};
function chart(g,pin){
  const st=replay(g),h=st.hist,R=g.rounds.length,mx=Math.max(50,...st.tot),sz=[25,50,100,200,250,500].find(s=>mx/s<=5)||1000,top=Math.ceil(mx/sz)*sz,k=pin??U.scrub??R,from=g.players.map(p=>p.join?Math.min(R,p.join.k):0);
  const X=i=>CX.l+i/R*(CX.r-CX.l),Y=v=>CX.b-v/top*(CX.b-CX.t); let grid="";
  for(let v=0;v<=top;v+=sz) grid+=`<line x1="${CX.l}" x2="${CX.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2b3550"/><text x="${CX.l-7}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
  const tick=Math.ceil(R/7); for(let i=0;i<=R;i+=tick) grid+=`<text x="${X(i)}" y="225" text-anchor="middle">${i}</text>`;
  return `<svg viewBox="0 0 330 230" width="100%" style="touch-action:pan-y" data-chart="1" role="img" aria-label="Running total by round. Full numbers are in the scorecard below."><g font-size="11.500" fill="#a9b3c9">${grid}</g><line x1="${X(k)}" x2="${X(k)}" y1="${CX.t}" y2="${CX.b}" stroke="#ffffff" stroke-opacity=".5"/>
  ${g.players.map((p,i)=>`<path d="M${h.map((s,j)=>j<from[i]?"":X(j).toFixed(1)+" "+Y(s.tot[i]).toFixed(1)).filter(Boolean).join("L")}" fill="none" stroke="${COL[p.pl]}" stroke-width="2" stroke-linejoin="round"/>`).join("")}
  ${g.players.map((p,i)=>k<from[i]?"":`<circle cx="${X(k)}" cy="${Y(h[k].tot[i])}" r="4.500" fill="${COL[p.pl]}" stroke="#000" stroke-width="2"/>`).join("")}</svg>
  <b class="sm">${k?"After round "+k:"Start"}</b><div class="lg">${ranks(h[k]).order.filter(i=>k>=from[i]).map(i=>`<div class="row sm" style="gap:8px"><i style="background:${COL[g.players[i].pl]}"></i><span class="grow cut">${esc(g.players[i].name)}</span><b>${h[k].tot[i]}</b></div>`).join("")}</div>`;
}
// Podium: winner in the middle on the tallest block, 2nd on the left, 3rd on the right
const PODH=[150,108,78];
function podSlots(g,st){ const r=ranks(st),top=r.order.slice(0,3); return (top.length>2?[top[1],top[0],top[2]]:[top[1],top[0]]).map(i=>({i,pl:r.order.indexOf(i),rank:r.rank[i]})); }
function podium(g,st){
  const F=facer(g.players); return `<div class="pod" role="img" aria-label="Podium: ${podSlots(g,st).slice().sort((a,b)=>a.pl-b.pl).map(s=>`${nth(s.rank)} ${esc(g.players[s.i].name)}, ${st.tot[s.i]} points`).join("; ")}">${podSlots(g,st).map(s=>{const p=g.players[s.i];
    return `<div class="pc${s.pl?"":" win"}" style="--c:${COL[p.pl]};--d:${(2-s.pl)*120}ms">${F(s.i)}<b class="cut">${esc(p.name)}</b><span class="dim sm">${st.tot[s.i]} points</span><div class="pbk" style="height:${PODH[s.pl]}px"><span>${nthUp(s.rank)}</span><em>${st.ph[s.i]} of 10 phases</em></div></div>`}).join("")}</div>`;
}
function result(){
  const g=G(),st=replay(g),w=winners(g),i0=w[0],rm=roundMs(g),ok=rm.map((t,k)=>[t,k+1]).filter(x=>x[0]!=null).sort((a,b)=>a[0]-b[0]),R=g.rounds.length;
  return `<div class="head"><button class="ib" data-a="tab" data-v="home" aria-label="Home">${BACK}</button><div class="dim" style="font-size:14px;font-weight:500;letter-spacing:0">${day(g.start,{day:"numeric",month:"long",year:"numeric"})}</div><button class="ib" data-a="sheet" data-v="ropts" aria-label="Game options">${MORE}</button></div>
  <h1 class="wins" style="font-size:clamp(40px,13vw,58px);line-height:1;letter-spacing:-.05em;margin:26px 0 0;overflow-wrap:anywhere">${esc(names(w.map(i=>g.players[i].name)))} ${w.length>1?"tie!":"wins!"}</h1>${g.players.length>1?podium(g,st):stairs(st.ph[i0],g.players[i0].pl)}
  <div class="facts dim sm">${g.nt?"":`<span><b>${hms(elapsed(g))}</b>total time</span>`}<span><b>${R}</b>${R===1?"round":"rounds"}</span><span><b>${st.tot[i0]}</b>winning score</span></div>
  ${ok.length>1?`<p class="dim sm">Average round ${hms(ok.reduce((a,x)=>a+x[0],0)/ok.length)}. Fastest was round ${ok[0][1]} (${hms(ok[0][0])}), longest was round ${ok.at(-1)[1]} (${hms(ok.at(-1)[0])}).</p>`:""}
  <div class="clip"><h2>Standings</h2>${standRows(g,roasts(g),reveal(g))}</div>
  ${(aw=>aw.length?`<h2>Game awards</h2><div class="aw">${aw.map(x=>`<div style="--c:${COL[g.players[x.i].pl]}"><b>${x.t}</b><span class="sm">${esc(g.players[x.i].name)}</span><span class="dim sm">${x.c}</span></div>`).join("")}</div>`:"")(awards(g,st))}
  <button class="btn pri" style="margin-top:22px" data-a="share">Share the full result as a photo</button><button class="btn" data-a="again" data-v="${g.id}">Play again, same players</button>
  ${R?`<h2>Score by round</h2><p class="dim sm" style="margin-bottom:12px">Lower is better. Slide across the chart to see any round.</p><div id="chart">${chart(g)}</div>
  <h2>Scorecard</h2><div class="tbl"><table><tr><th>Round</th>${g.players.map(p=>`<th>${esc(p.name)}</th>`).join("")}<th>Time</th></tr>${g.rounds.map((r,k)=>`<tr><td>${k+1}</td>${r.map((e,i)=>`<td>${e?e.pts+(st.hist[k+1].ph[i]>st.hist[k].ph[i]?" ✓":""):"–"}</td>`).join("")}<td class="dim">${rm[k]==null?"–":hms(rm[k])}</td></tr>`).join("")}<tr><td><b>Total</b></td>${st.tot.map(t=>`<td><b>${t}</b></td>`).join("")}<td><b>${g.nt?"–":hms(elapsed(g))}</b></td></tr></table></div><p class="dim sm" style="margin:8px 0 18px">✓ means the phase was completed that round.${g.players.some(p=>p.join&&p.join.pts)?" Totals include starting points of players who joined late.":""}</p>
  <h2>Round by round</h2><p class="dim sm" style="margin-bottom:6px">Tap a round to see how it was scored.</p>${roundDetail(g,st,rm)}
  <button class="btn" style="margin-top:18px" data-a="sheet" data-v="rounds">Fix a score</button>`:""}`;
}
// Round by round: tap a round to see who dealt, each player's phase, made or missed, points, total and place after it
// One line a round: every player's points with ✓ (phase made) or ✗ (missed), in seat order
const rline=(g,st,k)=>`<span class="rl">${g.rounds[k].map((e,i)=>e?`<span><i style="background:${COL[g.players[i].pl]}"></i>${esc(g.players[i].name)} <b>${e.pts}</b>${g.mode==="classic"&&st.hist[k].ph[i]<10?(st.hist[k+1].ph[i]>st.hist[k].ph[i]?`<em class="ok">✓</em>`:`<em>✗</em>`):""}</span>`:"").join("")}</span>`;
function roundDetail(g,st,rm){
  return g.rounds.map((r,k)=>{ const LT=liveTitles(g,k+1).out,R=ranks(st.hist[k+1]),D=g.track?dealer(g,k):-1,out=r.map((e,i)=>e&&e.pts===0?g.players[i].name:null).filter(Boolean);
    return `<details class="rd"><summary><span class="row"><b>Round ${k+1}</b><span class="dim sm grow cut">${out.length?esc(names(out))+" went out":"Nobody went out"}</span><span class="dim sm">${rm[k]==null?"":hms(rm[k])}</span><span class="pm" aria-hidden="true"></span></span>${rline(g,st,k)}</summary>
    ${D>=0?`<p class="dim sm" style="padding-top:6px">${esc(g.players[D].name)} dealt</p>`:""}<div class="rows">${R.order.filter(i=>r[i]).map(i=>{ const on=Math.min(10,st.hist[k].ph[i]+1),made=st.hist[k+1].ph[i]>st.hist[k].ph[i];
      return `<div><span class="grow"><b class="cut">${esc(g.players[i].name)}</b><span class="dim sm cut">${g.mode==="classic"&&st.hist[k].ph[i]===10?"Phase 10 already done, going for the win":`Phase ${on}${g.mode==="classic"?(made?", made it ✓":", missed"):""} · ${esc(g.phases[on-1])}`}</span>${awUsed(r[i])?`<span class="dim sm" style="display:block">Used ${plural(awUsed(r[i]),"steal")}</span>`:""}${LT[i]?`<span class="sm" style="display:block;margin-top:2px"><b>${esc(LT[i].t)}</b> <span class="dim">${esc(LT[i].c)}</span></span>`:""}</span><span style="text-align:right;white-space:nowrap"><b>+${r[i].pts}</b><br><span class="dim sm">${st.hist[k+1].tot[i]} total, ${nth(R.rank[i])}</span></span></div>`; }).join("")}</div></details>`; }).join("");
}
// Game awards, only when they really happened: Comeback (climbed 2+ places), Unstoppable (3+ phases made in a row,
// Classic), Empty hand (went out 2+ times), Metronome (most even scorer, 3+ rounds). Everyone left without one gets a smaller award from their own game (XP in lines.js), so everyone has exactly one, listed in the order they finished
function awards(g,st){
  const n=g.players.length,R=g.rounds.length,F=ranks(st).rank,out=[]; if(!R) return out;
  let cb=null,un=null,eh=null,me=null,bh=null,sk=null;
  g.players.forEach((p,i)=>{ const e=g.rounds.map(r=>r[i]),pts=e.filter(Boolean).map(x=>x.pts);
    let worst=0; for(let k=1;k<=R;k++) if(e[k-1]) worst=Math.max(worst,ranks(st.hist[k]).rank[i]);
    if(worst-F[i]>=2&&(!cb||worst-F[i]>cb.d)) cb={i,d:worst-F[i],a:worst};
    if(g.mode==="classic"){ let run=0,top=0; e.forEach((x,k)=>{ if(!x) return; run=st.hist[k+1].ph[i]>st.hist[k].ph[i]?run+1:0; top=Math.max(top,run); }); if(top>=3&&(!un||top>un.v)) un={i,v:top}; }
    const z=pts.filter(x=>x===0).length; if(z>=2&&(!eh||z>eh.v)) eh={i,v:z};
    const mx=Math.max(0,...pts); if(!bh||mx>bh.v) bh={i,v:mx};
    if(g.mode==="classic"){ let run=0; e.forEach((x,k)=>{ if(!x||st.hist[k].ph[i]>=10) return; run=st.hist[k+1].ph[i]>st.hist[k].ph[i]?0:run+1; if(run>=3&&(!sk||run>sk.v)) sk={i,v:run,p:st.hist[k].ph[i]+1}; }); }
    if(pts.length>=3){ const m=pts.reduce((a,b)=>a+b,0)/pts.length,sd=Math.sqrt(pts.reduce((a,b)=>a+(b-m)**2,0)/pts.length); if(!me||sd<me.sd) me={i,sd,m}; } });
  // Several funny versions of each award; the game's id picks one, so each game reads differently
  let seed=[...(g.id+"aw")].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
  const say=(i,list,vals)=>{ seed=(seed*1103515245+12345)>>>0; const [t,c]=list[(seed>>>8)%list.length]; const fx=s=>s.replace(/\{(\w)\}/g,(_,k)=>vals[k]); out.push({i,t:fx(t),c:fx(c)}); };
  if(cb) say(cb.i,[["Comeback","From {a} to {b}. Nobody saw it coming."],["Plot Twist","Was {a}. Finished {b}. Rude."],["Rise from the Ashes","{a} to {b}. Somebody call a film crew."],["Not Done Yet","Climbed from {a} to {b}. Never give up."],["Glow Up","Started the climb at {a}. Ended {b}."],...XA.cb],{a:nth(cb.a),b:nth(F[cb.i])});
  if(un) say(un.i,[["Unstoppable","{v} phases in a row. Show-off."],["On Fire","{v} straight phases. Someone call the fire brigade."],["Hot Streak","{v} in a row. The deck was rigged. Probably."],["Speed Run","{v} phases back to back. Any% world record."],["Cheat Code","{v} phases without missing. Suspicious."],...XA.un],{v:un.v});
  if(eh) say(eh.i,[["Empty Hand","Went out {v} times. Cards fear them."],["Houdini","Vanished {v} times. Zero points left behind."],["Card Allergy","Got rid of everything {v} times."],["Gone Again","Out first {v} times. Bye."],["Clean Sweep","{v} empty hands. Very tidy."],...XA.eh],{v:eh.v});
  if(me&&n>1) say(me.i,[["Metronome","About {m} points every round. Tick tock."],["Captain Consistent","Around {m} a round. Like clockwork."],["Steady Hands","Always about {m}. Boring, but steady."],["Same Again","About {m} every single round. Copy, paste."],["Cruise Control","Locked in at about {m} a round."],...XA.me],{m:Math.round(me.m)});
  if(bh&&bh.v>=50) say(bh.i,[["Heaviest Hand","Held {v} points in one round. Arms of steel."],["Card Hoarder","{v} points in a single round. Kept them all."],["Ouch Award","One round, {v} points. We felt that."],["Pack Mule","Carried {v} points in one go."],...XA.bh],{v:bh.v});
  if(sk&&sk.v>=3) say(sk.i,[["Long Stay","Stuck on phase {p} for {v} rounds. Moved in."],["Phase {p} Fan Club","{v} rounds there. President for life."],["Groundhog Day","Phase {p}, {v} rounds in a row."],["Parking Ticket","Parked on phase {p} for {v} rounds."],...XA.sk],{p:sk.p,v:sk.v});
  // One award each: whoever earned several keeps one of them, picked by the game's id
  g.players.forEach((p,i)=>{ const m=out.filter(x=>x.i===i); if(m.length<2) return; seed=(seed*1103515245+12345)>>>0; const keep=m[(seed>>>8)%m.length]; m.forEach(x=>{ if(x!==keep) out.splice(out.indexOf(x),1); }); });
  const used=new Set(out.map(x=>x.t)),W=winners(g),most=Math.max(...st.tot);
  g.players.forEach((p,i)=>{ if(out.some(x=>x.i===i)) return;
    const e=g.rounds.map(r=>r[i]).filter(Boolean),pts=e.map(x=>x.pts),cnt=f=>pts.filter(f).length,V={t:st.tot[i],r:e.length,m:Math.max(0,...pts),f:cnt(x=>x===5),b:cnt(x=>x>=50),a:e.reduce((s,x)=>s+awUsed(x),0),g:st.tot[i]-st.tot[W[0]],h:st.ph[i]},z=cnt(x=>x===0),K=[];
    if(W.includes(i)) K.push("win"); else { if(F[i]===Math.max(...F)&&n>2) K.push("last"); if(F[i]===2&&V.g>0) K.push("near"); }
    if(V.a>1) K.push("aw"); if(V.f>1) K.push("five"); if(V.b>1) K.push("big"); if(z===1) K.push("once"); if(!z&&e.length>2) K.push("never"); if(V.t===most&&V.t>0) K.push("most");
    // two out of three times something that really stood out, otherwise one that fits everybody
    seed=(seed*1103515245+12345)>>>0; const own=K.flatMap(k=>XP[k]),all=(V.r>1?XP.any:XP.one),ok=l=>l.filter(x=>!used.has(x[0])),a=ok(own),c=ok(all),l=a.length&&((seed>>>9)%3||!c.length)?a:c.length?c:all;
    say(i,l,V); used.add(out.at(-1).t); });
  const o=ranks(st).order; return out.sort((a,b)=>o.indexOf(a.i)-o.indexOf(b.i));
}
// The picture to share: the whole result page as one wide photo, in columns (drawn as SVG, saved as PNG)
// The logo is painted on top of the share picture. Opened straight from a file, browsers block that, so it is left out there.
// A text on a picture, cut with … when it is wider than its place
const fitW=(()=>{ let m; return (t,z,b,w)=>{ m??=document.createElement("canvas").getContext("2d"); m.font=`${b} ${z}px -apple-system,system-ui,'Segoe UI',sans-serif`; if(m.measureText(t).width<=w) return t; const c=[...t]; while(c.length>1&&m.measureText(c.join("").trimEnd()+"…").width>w) c.pop(); return c.join("").trimEnd()+"…"; }; })();
const LOGO=new Image(); LOGO.src="logo.webp";
async function makePoster(){
  const g=G(),id=g.id,st=replay(g),r=ranks(st),w=winners(g),n=g.players.length,R=g.rounds.length,fun=roasts(g),rv=reveal(g),rm=roundMs(g),L=20,W=540,E=W-L,GOLD="#ffc62e"; poster=null;
  let lh=0; if(location.protocol.startsWith("http")) try{ await LOGO.decode(); lh=1; }catch(e){}
  // Every part is drawn by itself in a 540 wide column; cut() closes a part, and at the end the parts are spread over the columns
  let y=0,o=""; const B=[],cut=head=>{ B.push({o,h:y,head}); o=""; y=0; }, PH=g.players.map(p=>S.players.find(q=>q.id===p.id)?.photo),FS=[],DIM="#a9b3c9",LINE="#2b3550";
  const T=(x,yy,t,size,{b=400,f="#ffffff",a="start",ls=0}={})=>o+=`<text x="${x}" y="${yy}" font-size="${size}" font-weight="${b}" fill="${f}" text-anchor="${a}" letter-spacing="${ls}">${esc(t)}</text>`;
  const rule=yy=>o+=`<rect x="${L}" y="${yy}" width="${E-L}" height="1" fill="${LINE}"/>`, H2=t=>{y+=52;T(L,y,t,21,{b:800,ls:-.5});y+=12;};
  const title=names(w.map(i=>g.players[i].name))+(w.length>1?" tie!":" wins!");
  // Podium, same as the result page: 2nd · 1st · 3rd
  { const sl=podSlots(g,st),wd=s=>s.pl?150:180,tw=sl.reduce((a,s)=>a+wd(s),0)+(sl.length-1)*10,base=y+194+(PH.some(Boolean)?108:0); let x=L+(E-L-tw)/2;
    sl.forEach(s=>{ const p=g.players[s.i],h=PODH[s.pl],w0=wd(s),cx=x+w0/2,top=base-h;
      if(PH.some(Boolean)){ const q=s.pl?33:44,cy=top-54-q; o+=`<circle cx="${cx}" cy="${cy}" r="${q}" fill="#0d1220" stroke="${s.pl?COL[p.pl]:GOLD}" stroke-width="3"/>`; if(PH[s.i]) FS.push([PH[s.i],cx,cy,q-1.5]); else T(cx,cy+q*.36,[...p.name][0].toUpperCase(),q,{b:800,f:DIM,a:"middle"}); }
      T(cx,top-30,fitW(p.name,s.pl?16:18,800,w0-2),s.pl?16:18,{b:800,a:"middle"}); T(cx,top-11,`${st.tot[s.i]} points`,13.5,{f:DIM,a:"middle"});
      o+=`<path d="M${x} ${base}V${top+10}q0-10 10-10h${w0-20}q10 0 10 10V${base}z" fill="${COL[p.pl]}"${s.pl?"":` stroke="${GOLD}" stroke-width="3"`}/>`;
      { const z=s.pl?40:54,n=nth(s.rank).split(/(?=\D)/); o+=`<text x="${cx}" y="${top+(s.pl?52:62)}" font-size="${z}" font-weight="850" fill="#0c0e10" text-anchor="middle">${n[0]}<tspan dy="${-z*.33}" font-size="${z/2}">${n.slice(1).join("")}</tspan></text>`; } if(!s.pl) T(cx,base-14,`${st.ph[s.i]} of 10 phases`,13,{b:650,f:"#0c0e10",a:"middle"});
      x+=w0+10; }); o+=`<rect x="${L}" y="${base}" width="${E-L}" height="2" fill="${LINE}"/>`; y=base+12; cut(); }
  [...(g.nt?[]:[[hms(elapsed(g)),"total time"]]),[R,R===1?"round":"rounds"],[st.tot[w[0]],"winning score"]].forEach((f,i)=>{T(L+i*170,80,f[0],32,{b:800,ls:-.5});T(L+i*170,103,f[1],15,{f:DIM});});
  const ok=rm.map((t,k)=>[t,k+1]).filter(x=>x[0]!=null).sort((a,b)=>a[0]-b[0]);
  if(ok.length>1) T(L,138,`Fastest: round ${ok[0][1]} (${hms(ok[0][0])}). Longest: round ${ok.at(-1)[1]} (${hms(ok.at(-1)[0])}).`,14,{f:DIM});
  const facts=o; o=""; y=0;
  H2("Standings");
  r.order.forEach(i=>{const p=g.players[i]; T(L,y+28,r.rank[i],17,{b:800,f:DIM}); T(L+34,y+28,fitW(p.name,19,750,400),19,{b:750}); T(E,y+28,st.tot[i],19,{b:750,a:"end"});
    T(L+34,y+50,fun[i].t,14.500,{b:700}); T(L+34,y+70,fun[i].c,14,{f:DIM}); T(L+34,y+90,`${st.ph[i]} of 10 phases`+(p.join?`, joined round ${p.join.k+1} at ${clockAt(p.join.t)} on Phase ${p.join.ph}${p.join.pts?` with ${p.join.pts} points`:""}`:""),13.500,{f:DIM});
    const v=rv[i],dn=v?(v.was||v.c?40:22):0; if(v){ T(L+34,y+112,v.s+(v.mv?` ${v.mv>0?"▲":"▼"}${Math.abs(v.mv)}`:""),13.5,{b:700,f:v.mv>0?"#2fd08c":v.mv<0?"#ff6b5e":"#ffffff"}); T(E,y+112,`${v.l}: ${v.t}`,13.5,{b:700,f:GOLD,a:"end"}); if(v.c) T(L+34,y+130,classMove(v),13,{b:700,f:v.c>0?"#2fd08c":"#ff6b5e"}); if(v.was) T(E,y+130,`Old title: ${v.was}`,13,{f:DIM,a:"end"}); }
    for(let k=0;k<10;k++) o+=`<rect x="${L+34+k*46.900}" y="${y+101+dn}" width="43" height="4" rx="2" fill="${k<st.ph[i]?COL[p.pl]:"#1b2338"}"/>`; y+=118+dn; rule(y); cut(B.length===1); });
  const aw=awards(g,st);
  if(aw.length){ H2("Game awards"); aw.forEach(x=>{ o+=`<rect x="${L}" y="${y+12}" width="4" height="44" rx="2" fill="${COL[g.players[x.i].pl]}"/>`; T(L+16,y+28,fitW(`${x.t}: ${g.players[x.i].name}`,16,750,480),16,{b:750}); T(L+16,y+50,x.c,14,{f:DIM}); y+=60; }); cut(true); }
  if(R){
    H2("Score by round"); T(L,y+12,"Lower is better",14,{f:DIM}); y+=22;
    const c=chart(g,R); o+=c.slice(0,c.indexOf("</svg>")+6).replace('width="100%"',`x="${L}" y="${y}" width="500" height="348"`); y+=356;
    r.order.forEach((i,k)=>{const x=L+(k%2)*260,yy=y+16+Math.floor(k/2)*26; o+=`<rect x="${x}" y="${yy-7}" width="16" height="4" rx="2" fill="${COL[g.players[i].pl]}"/>`; T(x+25,yy,fitW(g.players[i].name,14,400,170),14); T(x+236,yy,st.tot[i],14,{b:700,a:"end"});}); y+=Math.ceil(n/2)*26; cut(true);
    H2("Scorecard"); const cw=(E-L-52)/(n+1),X=i=>L+52+(i+1)*cw,fs=n>6?11:n>4?12.500:14, fit=t=>fitW(t,fs,700,cw-7);
    const line=(a,opt)=>{ a.forEach((t,i)=>T(i?X(i-1):L,y+22,t,fs,{...opt,...(i?{a:"end"}:{}),...(i===0||i===n+1?{f:DIM}:{})})); y+=33; rule(y); };
    line(["Round",...g.players.map(p=>fit(p.name)),"Time"],{b:700});
    g.rounds.forEach((q,k)=>line([k+1,...q.map((e,i)=>e?e.pts+(st.hist[k+1].ph[i]>st.hist[k].ph[i]?" ✓":""):"–"),rm[k]==null?"–":hms(rm[k])],{}));
    line(["Total",...st.tot,g.nt?"–":hms(elapsed(g))],{b:800}); y+=24; T(L,y,"✓ means the phase was completed that round.",13,{f:DIM}); cut(true);
  }
  // Spread the parts over 3 to 6 columns, in order and as even as possible, and keep the shape closest to a normal wide photo
  const TOP=196,PAD=20,up=b=>b.head?22:0,high=c=>c.reduce((a,b)=>a+b.h,0)-(c[0]?up(c[0]):0);
  const spread=k=>{ let lo=0,hi=B.reduce((a,b)=>a+b.h,0),best; while(hi-lo>1){ const m=(lo+hi)/2,cs=[[]]; for(const b of B){ if(cs.at(-1).length&&high([...cs.at(-1),b])>m) cs.push([]); cs.at(-1).push(b); } if(cs.length<=k&&cs.every(c=>high(c)<=m)){ best=cs; hi=m; } else lo=m; } return best||[B]; };
  const [cols,PW,H]=[3,4,5,6].map(k=>{ const c=spread(k); return [c,Math.max(3,c.length)*W+PAD*2,Math.ceil(TOP+Math.max(...c.map(high))+36)]; }).sort((a,b)=>Math.abs(Math.log(a[1]/a[2]/1.6))-Math.abs(Math.log(b[1]/b[2]/1.6)))[0];
  // As sharp as an iPhone allows (a canvas may hold about 16 million dots), never above 3 times
  const Q=Math.min(3,Math.sqrt(16e6/(PW*H))), hx=lh?PAD+L+256:PAD+L, body=cols.map((c,k)=>{ let yy=TOP-(c[0]?up(c[0]):0); return (k?`<rect x="${PAD+k*W}" y="${TOP}" width="1" height="${H-TOP-36}" fill="${LINE}"/>`:"")+c.map(b=>{ if(b===B[0]) FS.forEach(f=>{ f[1]+=PAD+k*W; f[2]+=yy; }); const r=`<g transform="translate(${PAD+k*W} ${yy})">${b.o}</g>`; yy+=b.h; return r; }).join(""); }).join("");
  o=""; { const w0=PW-W-PAD-hx-20,z=Math.min(66,w0/(title.length*.56)); T(hx,96,fitW(title,z,800,w0),z,{b:800,ls:-2,f:GOLD}); } T(hx,132,`Phase 10 Scorer, ${day(g.start,{day:"numeric",month:"long",year:"numeric"})}`,17,{f:DIM});
  const s=`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(PW*Q)}" height="${Math.round(H*Q)}" viewBox="0 0 ${PW} ${H}" font-family="-apple-system,system-ui,'Segoe UI',sans-serif"><rect width="${PW}" height="${H}" fill="#000"/>${o}<g transform="translate(${PW-PAD-W} 0)">${facts}</g>${body}</svg>`;
  raster(s,PW,H,Q,FS,lh&&[PAD+L-6,10,244,160]).then(b=>{ if(b&&U.gid===id) poster={id,b}; },()=>toast("The picture could not be made"));
}
// Turns a drawing into a PNG. The photos and the logo go on the canvas themselves: Safari may skip pictures inside an SVG
async function raster(svg,PW,H,Q,FS,logo){
  const pics=(await Promise.all(FS.map(async([u,...a])=>{ const i=new Image(); i.src=u; try{ await i.decode(); return [i,...a]; }catch(e){ return null; } }))).filter(Boolean);
  const im=new Image(); await new Promise((ok,no)=>{ im.onload=ok; im.onerror=no; im.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg); });
  const c=document.createElement("canvas"); c.width=Math.round(PW*Q); c.height=Math.round(H*Q); const x=c.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(im,0,0,c.width,c.height); if(logo) x.drawImage(LOGO,...logo.map(v=>v*Q));
  pics.forEach(([i,cx,cy,q])=>{ x.save(); x.beginPath(); x.arc(cx*Q,cy*Q,q*Q,0,7); x.clip(); x.drawImage(i,(cx-q)*Q,(cy-q)*Q,q*2*Q,q*2*Q); x.restore(); });
  return new Promise(ok=>c.toBlob(ok,"image/png"));
}
async function giveFile(blob,name,title){
  const f=new File([blob],name,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f],title}); return true; }catch(e){ if(e.name==="AbortError") return false; } }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),9000); return true;
}

// ───────── Share tab: names, photos and games in one file, for the friends app ─────────
// Titles, ranks and win rates are never in the file: they are worked out from the games, so a friend with the same games sees the same page
const tick=on=>`<b class="tk${on?" on":""}" aria-hidden="true">${on?"✓":""}</b>`;
const inGames=()=>new Set(S.games.filter(g=>U.sh.g.has(g.id)).flatMap(g=>g.players.map(p=>p.id)));
function shareTab(){
  const a=done(),u=U.sh??={g:new Set(a.map(g=>g.id)),p:new Set(S.players.map(p=>p.id)),pic:true},must=inGames(),L=[...S.players].sort(az),n=L.filter(p=>must.has(p.id)||u.p.has(p.id)),pics=n.filter(p=>p.photo).length;
  const chip=(k,t,on)=>`<button data-a="shg" data-v="${k}" aria-pressed="${on}">${t}</button>`,all=u.g.size===a.length;
  const pl=ON?"":live().filter(g=>g.start>Date.now()-432e5).map(g=>`<h2>Playing now, round ${g.rounds.length+1}</h2><p class="dim sm" style="margin-bottom:12px">${esc(names(g.players.map(p=>p.name)))}. Friends can watch the scores change.</p><button class="btn pri" data-a="livelink" data-v="${g.id}">Share the live link</button>`).join("");
  if(!L.length&&!a.length) return `<h1>Share</h1>${pl}<p class="dim">Nothing to share yet. Add players or finish a game first.</p>${onlineBox()}${tabs()}`;
  return `<h1>Share</h1><p class="dim sm">Your friends tap the link and see the names, titles, win rates and every round. They can only look.</p>${pl}${ON?onlineBox()+`<h2 style="margin-top:44px">Or send only some games</h2><p class="dim sm">A long link with only what you pick here. It keeps showing these scores, also after new games.</p>`:""}
  ${a.length?`<h2>Games <span class="dim sm">${u.g.size} of ${a.length}</span></h2><div class="chips">${chip("all","All games",all)}${a.length>1?chip("last","Last game",!all&&u.g.size===1&&u.g.has(a[0].id)):""}${chip("none","No games",!u.g.size)}</div>
  <div class="rows" style="margin-top:6px">${a.map(g=>`<button data-a="shgame" data-v="${g.id}" aria-pressed="${u.g.has(g.id)}"><span class="grow"><b class="cut">${esc(names(winners(g).map(i=>g.players[i].name)))} won, ${day(g.start,{weekday:"short",day:"numeric",month:"short"})}</b><span class="dim sm cut">${plural(g.rounds.length,"round")}, ${esc(g.players.map(p=>p.name).join(", "))}</span></span>${tick(u.g.has(g.id))}</button>`).join("")}</div>
  <p class="dim sm" style="margin-top:10px">Titles, ranks and win rates come from the games. Send all games to show the same numbers as yours.</p>`:""}
  ${L.length?`<h2>Players <span class="dim sm">${n.length} of ${L.length}</span></h2>${must.size?`<p class="dim sm" style="margin-bottom:10px">Everyone in a chosen game comes along.</p>`:""}<div class="chips">${L.map(p=>`<button data-a="shp" data-v="${p.id}" aria-pressed="${must.has(p.id)||u.p.has(p.id)}">${esc(p.name)}</button>`).join("")}</div>`:""}
  ${pics?`<h2>Photos</h2><div class="chips"><button data-a="shpic" data-v="1" aria-pressed="${u.pic}">With photos</button><button data-a="shpic" data-v="" aria-pressed="${!u.pic}">Without photos</button></div><p class="dim sm" style="margin-top:10px">Photos travel small, and make the link longer.</p>`:""}
  <button class="btn ${ON||pl?"":"pri"}" style="margin-top:26px" data-a="shlink" ${n.length||u.g.size?"":"disabled"}>${n.length||u.g.size?`Send a copy: ${[u.g.size?plural(u.g.size,"game"):"",n.length?plural(n.length,"player"):""].filter(Boolean).join(", ")}`:"Choose something to share"}</button>${ON?"":`<p class="dim sm" style="margin-top:10px">A copy keeps showing these scores. After new games, send a new one.</p>`}
  ${ON?"":onlineBox()}${tabs()}`;
}
function shareData(){ const u=U.sh,must=inGames(); return {share:1,made:Date.now(),v:2,players:S.players.filter(p=>must.has(p.id)||u.p.has(p.id)).map(({photo,...p})=>u.pic&&photo?{...p,photo}:p),
  games:done().filter(g=>u.g.has(g.id)).map(({lock,hidden,...g})=>({...g,draft:newLine(g)}))}; }
// ───────── The link: everything, with small photos, packed behind the # of the friends app's address (that part never leaves the phone it is opened on) ─────────
// p = players [id,name,colour,king or queen,1 = not on the Players list], f = small photos in the same order, g = games, a score = points*8 + 4 if the phase was made + steals, -1 = had not joined yet
const b64=u=>btoa(Array.from(u,c=>String.fromCharCode(c)).join("")).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""), unb64=t=>Uint8Array.from(atob(t.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const pipe=async(u,T)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
const JPG="data:image/jpeg;base64,";
async function tiny(u,z=64,q=.45){ try{ const i=new Image(); i.src=u; await i.decode(); const c=document.createElement("canvas"); c.width=c.height=z; const x=c.getContext("2d"); x.imageSmoothingQuality="high"; x.drawImage(i,0,0,z,z); return c.toDataURL("image/jpeg",q).slice(JPG.length); }catch(e){ return 0; } }
async function packShare(d){
  const P=d.players.map(p=>[p.id,p.name,p.pl,p.t||""]),at=q=>{ let i=P.findIndex(p=>p[0]===q.id); if(i<0) i=P.push([q.id,q.name,q.pl,"",1])-1; return i; },F=await Promise.all(d.players.map(p=>p.photo?tiny(p.photo):0)),sec=x=>x==null?-1:Math.round(x/1000);
  const g=d.games.map(g=>[g.id,g.start,g.endAt?sec(g.endAt-g.start):-1,sec(g.off),(g.ended?1:0)+(g.nt?2:0)+(g.track?4:0)+(g.mode==="shared"?8:0),g.first,g.players.map(p=>[at(p),p.pl,...(p.join?[p.join.k,sec(p.join.t-g.start),p.join.ph,p.join.pts]:[])]),g.rounds.map(r=>r.map(e=>e?e.pts*8+(e.done?4:0)+(e.aw||0):-1)),g.rt.map(sec),g.ov,g.phases.every((p,i)=>p===STD[i])?0:g.phases]);
  const u=new TextEncoder().encode(JSON.stringify({m:d.made,p:P,g,f:F})); return window.CompressionStream?"1"+b64(await pipe(u,new CompressionStream("deflate"))):"0"+b64(u);
}
async function unpackShare(t){
  let u=unb64(t.slice(1)); if(t[0]==="1") u=await pipe(u,new DecompressionStream("deflate")); const {m,p,g,f=[]}=JSON.parse(new TextDecoder().decode(u)),ms=x=>x<0?null:x*1000;
  return {share:1,made:m,players:p.map((x,i)=>[...x.slice(0,4),f[i],x[4]]).filter(x=>!x[5]).map(([id,name,pl,t,ph])=>({id,name,pl,t,...(ph?{photo:JPG+ph}:{})})),games:g.map(([id,start,end,off,f,first,ps,R,rt,ov,ph])=>({id,start,endAt:end<0?null:start+end*1000,off:ms(off),ended:!!(f&1),nt:!!(f&2),track:!!(f&4),mode:f&8?"shared":"classic",first,ov,phases:ph||[],
    players:ps.map(([i,pl,k,t,jp,pts])=>({id:p[i][0],name:p[i][1],pl,...(k==null?{}:{join:{k,t:start+t*1000,ph:jp,pts}})})),rounds:R.map(r=>r.map(e=>e<0?null:{pts:e>>3,done:!!(e&4),aw:e&3})),rt:rt.map(ms)}))};
}
async function openLink(){ const b=GUEST&&location.hash.match(/^#b=([0-9a-f]{32})$/); if(b){ localStorage.setItem(BOARD,b[1]); localStorage.removeItem(LVC); if(/[?&]live\b/.test(location.search)) go("watch"); return pull(true); }
  const t=location.hash.match(/^#s=([01][\w-]+)/); if(!GUEST||!t) return;
  let raw,d; try{ raw=await unpackShare(t[1]); d=clean(raw); }catch(e){ LINKBAD=true; render(); return; }
  localStorage.removeItem(BOARD); const c=location.search.match(/[?&]lv=([0-9a-f]{32})\b/); c?localStorage.setItem(LVC,c[1]):localStorage.removeItem(LVC); showShared(d,raw); peek(); try{ history.replaceState(null,"",location.pathname); }catch(e){} }   // the address is only cleaned once everything is in
let LINKBAD=false;
// Friends app: what is opened takes the place of what was there. Photos that came before stay when the new one has none
function showShared(d,raw){
  LINKBAD=false; const nG=d.games.length,nP=d.players.length,made=Math.round(+raw.made)||0,was=+localStorage.getItem(KEY+".made")||0,put=()=>{
    S.players.forEach(o=>{ const p=o.photo&&d.players.find(x=>key(x.name)===key(o.name)); if(p&&!p.photo) p.photo=o.photo; });
    try{ localStorage.setItem(KEY,JSON.stringify(d)); localStorage.setItem(KEY+".made",made); }catch(e){ return toast("No space left on this device"); }
    S=d; U.sf=undefined; go("home",{gid:null}); toast(`Showing ${names([nG?plural(nG,"game"):"",nP?plural(nP,"player"):""].filter(Boolean))||"an empty file"}`); };
  made&&made<was?ask({title:"These scores are older",text:`They were sent on ${longDay(made)} at ${clockAt(made)}. The one you see now is newer.`,yes:"Show the older one",fn:put}):put();
}

// ───────── Online: the owner's scores in a small database (Supabase), read by friends through one short link that never changes ─────────
// The key below is made to be public. It can only log in, and read a board when you know its 32 letter code; the rules live in the database itself.
// The owner's phone stays the real one: everything is saved there first, and a copy goes online a moment later. ON = {id,at,rt,exp,dev} when logged in
const CLOUD="https://xjcwvheyjzlfdtuvdlct.supabase.co", PUB="sb_publishable_mzvFO2NrmDef2w-Mk_qVCA_1i2sYJFa", BOARD=KEY+".board", ONKEY=KEY+".online";
let ON=null, sent="", onT=null, busy=false, onMsg="", pullMsg="", seen="";
if(!GUEST) try{ ON=JSON.parse(localStorage.getItem(ONKEY)); }catch(e){}
const keepOn=()=>{ try{ ON?localStorage.setItem(ONKEY,JSON.stringify(ON)):localStorage.removeItem(ONKEY); }catch(e){} };
async function cloud(path,{method="GET",body,at,prefer}={}){
  const x=new AbortController(),t=setTimeout(()=>x.abort(),20000);
  try{ const q=await fetch(CLOUD+path,{method,signal:x.signal,cache:"no-store",headers:{apikey:PUB,...(at?{Authorization:"Bearer "+at}:{}),...(body?{"Content-Type":"application/json"}:{}),...(prefer?{Prefer:prefer}:{})},body:body&&JSON.stringify(body)});
    const j=await q.json().catch(()=>null); if(!q.ok) throw Object.assign(new Error(j?.msg||j?.message||j?.error_description||"error"),{status:q.status}); return j; }finally{ clearTimeout(t); } }
const logged=j=>({at:j.access_token,rt:j.refresh_token,exp:Date.now()+(j.expires_in||3600)*1000});
async function token(){ if(ON.exp-Date.now()<9e4){ const me=ON; try{ const j=await cloud("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:{refresh_token:me.rt}}); if(ON!==me) throw new Error("off"); Object.assign(ON,logged(j)); keepOn(); }catch(e){ if(e.status>=400&&e.status<500&&e.status!==429) e.out=true; throw e; } } return ON.at; }
// What friends get: every finished game, a game being played today (without the scores still being typed), names and photos
function boardData(){ return {players:S.players,games:S.games.filter(g=>finished(g)||(g.rounds.length&&g.start>Date.now()-432e5)).map(({lock,hidden,...g})=>({...g,draft:newLine(g)}))}; }
const REST="/rest/v1/boards";
function later(){ if(LV&&!ON){ clearTimeout(lvT); lvT=setTimeout(pushLive,1500); } if(!ON||!ON.id) return; clearTimeout(onT); onT=setTimeout(push,1500); }
// Play app: one game live without a login, names and scores only. LV = {gid,id,k} : the game, the code in the link, and the secret that lets only this phone change it
const LVKEY=KEY+".live", hex=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("");
let LV=null, lvT=null, lvSent="", lvBusy=false; if(!GUEST) try{ LV=JSON.parse(localStorage.getItem(LVKEY)); }catch(e){}
// The code and its secret belong to the phone, not to one game: the links from the Share tab carry the code, so a viewer's Watch Live tab also finds the next shared game
const MEKEY=KEY+".me"; function meLv(){ let m=null; try{ m=JSON.parse(localStorage.getItem(MEKEY)); }catch(e){} if(!m||!m.id||!m.k){ m=LV?{id:LV.id,k:LV.k}:{id:hex(),k:hex()}; try{ localStorage.setItem(MEKEY,JSON.stringify(m)); }catch(e){} } return m; }
const keepLv=()=>{ try{ LV?localStorage.setItem(LVKEY,JSON.stringify(LV)):localStorage.removeItem(LVKEY); }catch(e){} };
const lvData=g=>{ const {lock,hidden,...x}=g; return {players:S.players.filter(p=>g.players.some(q=>q.id===p.id)).map(({photo,...p})=>p),games:[{...x,draft:newLine(g)}]}; };
const putLive=(v,d)=>cloud("/rest/v1/rpc/put_live",{method:"POST",body:{code:v.id,secret:v.k,game:d}});
async function dropLive(v){ return cloud("/rest/v1/rpc/stop_live",{method:"POST",body:{code:v.id,secret:v.k}}); }
async function pushLive(){
  if(!LV||ON||GUEST) return; if(lvBusy) return later(); const v=LV,g=S.games.find(x=>x.id===v.gid);
  if(!g||(finished(g)&&(g.endAt||g.start)<Date.now()-864e5)){ LV=null; lvSent=""; keepLv(); if(!g) dropLive(v).catch(()=>{}); return; }   // deleted, or over for a day: it is gone online as well
  const d=lvData(g),now=JSON.stringify(d); if(now===lvSent) return; lvBusy=true;
  try{ const a=await putLive(v,d); if(LV!==v) return; if(a==="ok") lvSent=now; else { LV=null; keepLv(); toast("The live link has stopped. Share it again"); if(U.view==="game"&&!U.sheet) render(); } }
  catch(e){ if(LV===v){ clearTimeout(lvT); lvT=setTimeout(pushLive,60000); } }
  finally{ lvBusy=false; } }
// First time in a game: ask, put it online, and only then offer the link, so a link that is sent always works
function startLive(){ const g=G(); if(!g) return;
  ask({title:"Share this game live?",text:"The names and scores of this game go online, and anyone with a link from this app can watch. No photos, and none of your other games. It is removed about a day after the last score.",yes:"Make the link",async fn(){ render(); toast("Making the link…");
    const v={gid:g.id,...meLv()},old=LV,at=U.view,d=lvData(g); let a; try{ a=await putLive(v,d); }catch(e){ return toast(e.status===404?"Live links aren't switched on yet":e.status?"That didn't work. Try again":"Can't make the link. Are you online?"); }
    if(a!=="ok") return toast(a==="full"?"Too many live games at the moment. Try again later":"That didn't work. Try again");
    if(!S.games.includes(g)) return dropLive(v).catch(()=>{}); LV=v; lvSent=JSON.stringify(d); keepLv(); later(); if(old&&old.id!==v.id) dropLive(old).catch(()=>{});
    if(U.gid===g.id&&U.view===at){ render(); ask({title:"Your live link is ready",text:"Send it to your friends. The scores change there by themselves after each round.",yes:"Send the link",no:"Later",fn:()=>A.livelink()}); } }}); }
function onSay(t){ onMsg=t; const e=$("#onst"); if(e) e.textContent=t; }
async function push(){
  if(!ON||!ON.id||LOADBAD) return; if(busy) return later(); const me=ON,d=boardData(),now=JSON.stringify(d); if(now===sent) return; busy=true; onSay("Sending…");
  try{ const got=await cloud(`${REST}?id=eq.${me.id}&data->>dev=eq.${me.dev}&select=id`,{method:"PATCH",at:await token(),prefer:"return=representation",body:{data:{...d,dev:me.dev},updated_at:new Date().toISOString()}});
    if(ON!==me) return; if(!got.length){ ON=null; keepOn(); sent=""; onMsg=""; if(U.view==="share") render(); return toast("Online is off here: another device sends the scores now, or sharing was stopped"); }
    sent=now; onSay(`Online and up to date, ${clockAt(Date.now())}`); if(JSON.stringify(boardData())!==now) later();
  }catch(e){ if(ON!==me) return; if(e.out){ ON=null; keepOn(); onMsg=""; if(U.view==="share") render(); toast("Log in again in Share to keep the scores online"); } else { onSay("Not sent yet. It tries again by itself"); clearTimeout(onT); onT=setTimeout(push,60000); } }
  finally{ busy=false; } }
addEventListener("online",()=>{ later(); if(GUEST) pull(); });
document.addEventListener("visibilitychange",()=>{ if(document.hidden){ if(ON&&ON.id) push(); else pushLive(); } else { later(); if(GUEST) pull(); } });
// The login box stays hidden, so nobody with the Play app tries it. It shows on a device that has been logged in before, or after 7 quick taps on the logo on Home
const OWN=KEY+".own"; if(ON) try{ localStorage.setItem(OWN,1); }catch(e){}
let ownNow=false, taps=[];
function showLogin(){ ownNow=true; if(U.view!=="share") A.tab("share"); else render(); $("#onmail")?.scrollIntoView({block:"center"}); }
if(!GUEST) document.addEventListener("click",ev=>{ if(!ev.target.classList?.contains("logo")||ON) return; const t=Date.now(); taps=taps.filter(x=>t-x<4000); taps.push(t); if(taps.length>=7){ taps=[]; showLogin(); } });
function onlineBox(){
  if(!ON&&!ownNow&&!localStorage.getItem(OWN)) return "";
  if(ON) return `<h2>Online</h2><p class="dim sm" id="onst" role="status" style="margin-bottom:12px">${onMsg||"Online"}</p><button class="btn pri" data-a="onlink">Send the link</button><button class="btn" data-a="livelink">Send the live link</button><p class="dim sm" style="margin:10px 0 14px">Always the same short link. It shows every game, names and photos, and changes by itself after each round. The live link opens straight on the game being played. Anyone who has a link can look.</p><button class="btn" data-a="onout">Log out on this device</button><button class="btn bad" data-a="onstop">Take everything offline</button>`;
  return `<h2 style="margin-top:44px">Online</h2><p class="dim sm">One short link that never changes and always shows the newest scores.</p><p class="sm" style="margin-top:8px"><b>Only the creator of this app can log in here.</b></p>
  <form id="onform" style="margin-top:12px"><input class="txt" id="onmail" type="email" autocomplete="username" autocapitalize="off" placeholder="Email" aria-label="Email"><input class="txt" id="onpass" style="margin-top:10px" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password"><p class="bad sm" id="onerr" role="alert" style="min-height:26px;padding-top:4px"></p><button class="btn" id="onbtn">Log in and go online</button></form>
  <p class="dim sm" style="margin-top:10px">This puts all your games, names and photos online. Anyone with the link can see them, so ask your friends first.</p>`; }
document.addEventListener("submit",ev=>{ if(ev.target.id==="onform"){ ev.preventDefault(); goOnline(); } });
async function goOnline(){
  const m=$("#onmail").value.trim(),w=$("#onpass").value,err=t=>{ const e=$("#onerr"); if(e) e.textContent=t; const b=$("#onbtn"); if(b){ b.disabled=false; b.textContent="Log in and go online"; } }; if(!m||!w) return err("Enter your email and password");
  $("#onbtn").disabled=true; $("#onbtn").textContent="Logging in…"; $("#onerr").textContent="";
  try{ const s=logged(await cloud("/auth/v1/token?grant_type=password",{method:"POST",body:{email:m,password:w}})),dev=localStorage.getItem(KEY+".dev")||uid(); localStorage.setItem(KEY+".dev",dev);
    const [old]=await cloud(`${REST}?select=id,updated_at,dev:data->>dev`,{at:s.at});
    const start=async()=>{ const body={data:{...boardData(),dev},updated_at:new Date().toISOString()},[b]=await cloud(REST+(old?`?id=eq.${old.id}&select=id`:"?select=id"),{method:old?"PATCH":"POST",at:s.at,prefer:"return=representation",body}); if(!b) throw new Error("gone");
      ON={...s,id:b.id,dev}; try{ localStorage.setItem(OWN,1); }catch(e){} sent=""; onMsg=`Online and up to date, ${clockAt(Date.now())}`; keepOn(); if(U.view==="share") render(); toast("Online. Send the link to your friends"); };
    if(old&&old.dev!==dev){ err(""); const bring=async()=>{ try{ const [b]=await cloud(`${REST}?id=eq.${old.id}&select=data`,{at:s.at}),d=clean(b.data); S=d; save(); go("home",{gid:null}); await start(); toast(`Your ${plural(done().length,"game")} and ${plural(S.players.length,"player")} are on this device now`); }catch(e){ toast("That didn't work. Try again"); } };
      return ask({title:"Your scores are already online",text:`Another device sent them on ${longDay(old.updated_at)}. New phone? Get them here. Or replace them with the ${plural(done().length,"game")} and ${plural(S.players.length,"player")} on this device. The link stays the same.`,alt:"Get them on this device",altFn:()=>S.games.length||S.players.length?ask({title:"Replace what is on this device?",text:`The ${plural(S.games.length,"game")} and ${plural(S.players.length,"player")} saved here are replaced by the ones that are online.`,yes:"Yes, get the online ones",bad:true,fn:bring}):bring(),yes:"Replace the online ones",bad:true,fn:()=>start().catch(()=>toast("That didn't work. Try again"))}); }
    await start();
  }catch(e){ err(e.status===400?"The email or password isn't right":e.status===429?"Too many tries. Wait a minute":"Can't reach the online storage. Are you online?"); } }
// Friends app: get the newest scores. What came last stays on the phone, so it also opens without internet
let pulling=false;
async function pull(first){
  const id=localStorage.getItem(BOARD); if(!GUEST||!id||pulling) return; pulling=true; if(first&&!S.games.length&&!S.players.length){ pullMsg="Getting the scores…"; render(); }
  try{ const j=await cloud("/rest/v1/rpc/get_board",{method:"POST",body:{code:id}}); if(localStorage.getItem(BOARD)!==id) return;
    if(!j&&PLAY){ localStorage.removeItem(KEY); S={v:2,players:[],games:[]}; seen=""; U.sheet=null; pullMsg="No game is shared live right now. It shows here by itself when one is."; return go(U.view==="home"?"home":"watch",{gid:null}); }
    if(!j){ [KEY,KEY+".made",BOARD].forEach(k=>localStorage.removeItem(k)); S={v:2,players:[],games:[]}; seen=""; U.sf=undefined; U.sheet=null; pullMsg="These scores aren't shared anymore."; return go("home",{gid:null}); }
    const was=pullMsg; pullMsg=""; LINKBAD=false; if(j.updated_at===seen){ if(was&&["home","watch"].includes(U.view)) render(); return; }
    const d=clean(j.data); seen=j.updated_at; S=d; U.sf=undefined; try{ localStorage.setItem(KEY,JSON.stringify(d)); localStorage.setItem(KEY+".made",Date.parse(j.updated_at)); }catch(e){}
    if(U.gid&&!d.games.some(g=>g.id===U.gid)) return go("home",{gid:null}); if(!U.sheet) render(); if(U.view==="result") makePoster();
  }catch(e){ pullMsg=S.games.length||S.players.length?"No connection, so these may not be the newest scores.":"Can't get the scores. Check your internet and tap the link again."; if(["home","watch"].includes(U.view)&&!U.sheet) render(); }
  finally{ pulling=false; } }
// A copy from a Play app: its Watch Live tab opens that phone's live game on a page of its own. The dot is looked up now and then
const LVC=KEY+".lv", lvCode=()=>GUEST&&!PLAY&&!localStorage.getItem(BOARD)?localStorage.getItem(LVC):null; let lvOn=false;
// A live game of a Play app has a home of its own. Only when this device also has a copy from that same Play app, Home goes there. Never to the scores of someone else, like the creator's
const sameCopy=()=>{ const g="phase10scorer.guest",c=localStorage.getItem(BOARD); return !!c&&!localStorage.getItem(g+".board")&&localStorage.getItem(g+".lv")===c; };
async function peek(){ const c=lvCode(); if(!c) return; try{ const j=await cloud("/rest/v1/rpc/get_board",{method:"POST",body:{code:c}}); lvOn=!!j&&clean(j.data).games.some(g=>!finished(g)); }catch(e){ return; } const d=$("nav .ld"); if(d&&lvCode()) d.classList.toggle("on",lvOn); }
if(GUEST&&!PLAY){ setInterval(()=>{ if(!document.hidden) peek(); },40000); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) peek(); }); }
let pulled=0; if(GUEST) setInterval(()=>{ const w=U.view==="watch"; if(document.hidden||!(w||PLAY||live().length)||Date.now()-pulled<(w&&live().length?19000:39000)) return; pulled=Date.now(); pull(); },5000);
// The live link: live.html?live#b=code opens straight on the game being played. The code stays after the #, so the same link also works in an older copy of the app
const liveUrl=()=>{ const id=GUEST?localStorage.getItem(BOARD):ON&&ON.id; if(id) return new URL("live.html?live"+(PLAY?"&play":""),location.href).href+"#b="+id; return !GUEST&&!ON&&LV&&LV.gid===U.gid?new URL("live.html?live&play",location.href).href+"#b="+LV.id:""; };
async function sendUrl(title,url){ if(navigator.share){ try{ return await navigator.share({title,url}); }catch(e){ if(e.name==="AbortError") return; } }
  try{ await navigator.clipboard.writeText(url); toast("Link copied. Paste it in a message"); }catch(e){ toast(url); } }
function watch(){
  const L=live(); if(L.length) U.wid=L[0].id; const g=!L.length&&S.games.find(x=>x.id===U.wid);   // the game that was being watched has just ended
  return `<div class="head"><button class="ib" data-a="tab" data-v="home" aria-label="Home">${BACK}</button><div>Live</div>${liveUrl()?`<button class="ib" data-a="livelink" aria-label="Share the live link">${SHARE}</button>`:`<span class="ib"></span>`}</div>
  ${pullMsg?`<p class="bad sm" role="status" style="text-align:center;margin:6px 0">${pullMsg}</p>`:""}
  ${L.map(g=>`<h1>Round ${g.rounds.length+1}</h1><p class="dim sm" style="margin-bottom:14px">Being played now. The scores change here by themselves after each round.</p>${g.nt?"":`<div class="facts dim sm lt2" data-lt="${g.id}" role="timer" aria-live="off">${liveTime(g)}</div>`}${liveStrip(g,g.rounds.length)}${g.rounds.length?`<h2>Rounds so far</h2><p class="dim sm" style="margin-bottom:6px">Tap a round to see how it was scored.</p>${roundDetail(g,replay(g),roundMs(g))}`:""}`).join("")}
  ${L.length?"":g&&finished(g)?`<h1>${esc(names(winners(g).map(i=>g.players[i].name)))} ${winners(g).length>1?"tie!":"wins!"}</h1><p class="dim sm">The game is over.</p>${g.players.length>1?podium(g,replay(g)):""}<button class="btn pri" data-a="open" data-v="${g.id}">See the full result</button>`:pullMsg?"":`<h1>No game right now</h1><p class="dim">Keep this page open. A game shows here by itself after its first round.</p>`}${tabs()}`; }
const playingNow=()=>live().map(g=>`<h2 style="margin-top:28px">Playing now, round ${g.rounds.length+1}</h2>${liveStrip(g,g.rounds.length)}`).join("")+(live().length?`<button class="btn pri" style="margin-top:14px" data-a="watch">Watch live</button>${liveUrl()?`<button class="btn" data-a="livelink">Share the live link</button>`:""}`:"");

// ───────── Players as a picture ─────────
const KINDS=["pro","mid","noob","newbie"];
const shareName=n=>n===1?"Share the picture":`Share the picture of ${n}`;
async function makePeople(x){
  const run=x.run=(x.run||0)+1; x.pic=null; if(!x.sel.size) return;
  const all=played(),TT=titles(all),l=byRate(all).filter(v=>x.sel.has(v.p.id)),W=560,L=24,E=W-24,GOLD="#ffc62e",DIM="#a9b3c9",LINE="#2b3550",FF="-apple-system,system-ui,'Segoe UI',sans-serif",HUE={pro:GOLD,mid:"#8fd0ff",noob:"#ff9d6b",newbie:"#7fe0a8"};
  let lh=0; if(location.protocol.startsWith("http")) try{ await LOGO.decode(); lh=1; }catch(e){}
  const m=document.createElement("canvas").getContext("2d"),wide=(t,z,b)=>{ m.font=`${b} ${z}px ${FF}`; return m.measureText(t).width; };
  const wrap=(t,z,b,w)=>{ const o=[""]; t.split(" ").forEach(s=>{ const n=o.at(-1)?o.at(-1)+" "+s:s; if(o.at(-1)&&wide(n,z,b)>w) o.push(s); else o[o.length-1]=n; }); return o; };
  const T=(px,y,t,z,{b=400,f="#ffffff",a="start"}={})=>`<text x="${px}" y="${y}" font-size="${z}" font-weight="${b}" fill="${f}" text-anchor="${a}">${esc(t)}</text>`;
  // One block a player; the first of a group carries the group's name above it
  const B=l.map((v,k)=>{ const c=cls(v),head=!k||cls(l[k-1])!==c,[t,say]=TT.get(v.p.id),X=L+84,w=E-X-(v.rn?138:0); let y=0,o="";
    if(head){ y=44; o+=T(L,32,CLASS[c][0],21,{b:800,f:HUE[c]}); }
    const y0=y; y+=32; o+=T(X,y,fitW(v.p.name,21,800,w),21,{b:800}); for(const s of wrap(t,15,700,w)){ y+=21; o+=T(X,y,s,15,{b:700,f:GOLD}); } for(const s of wrap(say,14,400,w)){ y+=19; o+=T(X,y,s,14); }
    y+=19; o+=T(X,y,v.n?`${nth(v.rk)} all time, won ${v.w} of ${plural(v.n,"game")}`:"Not played yet",13,{f:DIM});
    if(v.rn){ o+=T(E,y0+34,Math.round(100*v.rw/v.rn)+"%",25,{b:800,a:"end"})+T(E,y0+54,`${v.rw} of ${v.rn} rounds won`,13,{f:DIM,a:"end"})+T(E,y0+78,`last game, ${ago(v.lg.t)}`,13,{f:DIM,a:"end"})+T(E,y0+96,`${v.lg.w} won, ${v.lg.n-v.lg.w} lost`,14,{a:"end"}); y=Math.max(y,y0+96); }
    y+=16; const cy=(y0+y)/2; o+=`<circle cx="${L+33}" cy="${cy}" r="33" fill="#0d1220" stroke="${HUE[c]}" stroke-width="2.5"/>`; if(!v.p.photo) o+=T(L+33,cy+10,[...v.p.name][0].toUpperCase(),28,{b:800,f:DIM,a:"middle"});
    return {o:o+`<rect x="${L}" y="${y}" width="${E-L}" height="1" fill="${LINE}"/>`,h:y+1,cy,u:v.p.photo}; });
  const n=l.length>24?3:l.length>8?2:1,sum=B.reduce((a,b)=>a+b.h,0),cols=[[]]; let h=0; B.forEach(b=>{ if(cols.length<n&&h&&h+b.h/2>sum/n){ cols.push([]); h=0; } cols.at(-1).push(b); h+=b.h; });
  const TOP=138,PW=W*cols.length,H=Math.ceil(TOP+Math.max(...cols.map(c=>c.reduce((a,b)=>a+b.h,0)))+22),Q=Math.min(3,Math.sqrt(16e6/(PW*H))),FS=[],hx=lh?L+176:L; let body="";
  cols.forEach((c,k)=>{ let y=TOP; c.forEach(b=>{ body+=`<g transform="translate(${k*W} ${y})">${b.o}</g>`; if(b.u) FS.push([b.u,k*W+L+33,y+b.cy,31.5]); y+=b.h; }); });
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(PW*Q)}" height="${Math.round(H*Q)}" viewBox="0 0 ${PW} ${H}" font-family="${FF}"><rect width="${PW}" height="${H}" fill="#000"/>${T(hx,72,l.length===1?"Player card":"Players",40,{b:800,f:GOLD})}${T(hx,100,`Phase 10 Scorer, ${day(Date.now(),{day:"numeric",month:"long",year:"numeric"})}`,15,{f:DIM})}${body}</svg>`;
  let blob; try{ blob=await raster(svg,PW,H,Q,FS,lh&&[L-6,16,166,109]); }catch(e){ return toast("The picture could not be made"); }
  if(blob&&U.sheet===x&&x.run===run){ x.pic=blob; const b=$("#psend"); if(b){ b.disabled=false; b.textContent=shareName(x.sel.size); } }
}

// ───────── Pop-up sheets ─────────
const shHead=(t,sub="")=>`<div class="row"><h2>${t}</h2><button class="ib" data-a="close" aria-label="Close">${X_}</button></div>${sub?`<p class="dim sm">${sub}</p>`:""}`;
const li=(a,v,t,cls="")=>`<button class="${cls}" style="font-weight:600" data-a="${a}" data-v="${v}">${t}</button>`, rows=h=>`<div class="rows">${h}</div>`;
const sheetFace=x=>{ const p=S.players.find(q=>x.id?q.id===x.id:key(q.name)===key(x.name||"")),u=x.photo||p?.photo; return u?face({photo:u}):`<span class="face">${CAM}</span>`; };
const SH={
  help(){ return shHead("Phases")+rows(G().phases.map((p,i)=>`<div style="min-height:44px;padding:8px 0"><b style="width:24px">${i+1}</b>${esc(p)}</div>`).join(""))+`<h2 style="margin:26px 0 4px">Card points</h2>`+rows(POINTS.map(p=>`<div style="min-height:44px;padding:8px 0"><span class="grow">${p[0]}</span><b>${p[1]}</b></div>`).join(""))+`<h2 style="margin:26px 0 4px">Steals, the house rule</h2><p class="dim">Someone discards a card you need? Shout "Steal!" before the next player draws. You take that card plus 2 extra cards from the draw pile. Tap one of your small grey orbs and it goes dark. Each player has 2 steals per round, and the turn order stays the same.</p>`; },
  opts(){ const g=G(); return shHead("Game options")+rows(li("sheet","help","Phases and card points")+li("livelink","","Share the live link")+(!ON&&LV&&LV.gid===g.id?li("lvstop","","Stop the live link"):"")+li("sheet","join","Add a player")+(g.rounds.length?li("undo","",`Undo round ${g.rounds.length}`)+li("sheet","rounds","Correct a round"):"")+li("pause","",g.paused?"Continue the timer":"Pause the timer")+li("sheet","dealer",g.track?"Change the dealer":"Track the dealer")+li("sheet","people","Rename players")+(g.rounds.length?li("sheet","endq","End game now"):"")+li("sheet","delq","Delete this game","bad")); },
  ropts(){ const g=G(); return shHead("Game options")+rows((g.rounds.length?li("sheet","rounds","Fix a score"):"")+(g.ended?li("reopen","","Keep playing this game"):"")+li("astext",g.id,"Share this game as text")+li("lock",g.id,g.lock?"Unlock this game":"Lock this game, so it can't be deleted")+(g.hidden?li("unhide","","Show it on the home screen again"):g.lock?"":li("sheet","delq","Take it off the home screen"))+(g.lock?"":li("delg",g.id,"Delete this game","bad"))); },
  dealer(){ const g=G(),D=dealer(g); return shHead("Who deals this round?","After this, whoever scores the most points in a round deals the next one.")+rows(g.players.map((p,i)=>g.draft[i]?li("deal",i,`<span class="grow">${esc(p.name)}</span>${g.track&&D===i?`<span class="tag">Dealer</span>`:""}`):"").join("")+(g.track?li("deal",-1,"Don't track the dealer"):"")); },
  rounds(){ const g=G(),st=replay(g); return shHead("Correct a round","Tap a round to correct it. Other rounds stay as they are.")+rows(g.rounds.map((r,k)=>`<button data-a="fix" data-v="${k}"><span class="grow"><b>Round ${k+1}</b>${rline(g,st,k)}</span><span class="dim">›</span></button>`).reverse().join("")); },
  people2(x){ const l=byRate(played()),all=x.sel.size===l.length,G=KINDS.map(k=>[k,l.filter(y=>cls(y)===k)]).filter(g=>g[1].length),n=x.sel.size;
    return shHead("Share players","Everyone, a group, a few, or just one. It becomes one picture.")+`<div class="chips" style="margin:14px 0 6px"><button data-a="psg" data-v="all" aria-pressed="${all}">Everyone</button>${G.length>1?G.map(([k,g])=>`<button data-a="psg" data-v="${k}" aria-pressed="${!all&&g.every(y=>x.sel.has(y.p.id))}">${CLASS[k][0]}</button>`).join(""):""}<button data-a="psg" data-v="none" aria-pressed="${!n}">No one</button></div>
    <div class="rows pick2">${l.map(y=>`<button data-a="psp" data-v="${y.p.id}" aria-pressed="${x.sel.has(y.p.id)}">${face(y.p,"f34")}<b class="grow cut">${esc(y.p.name)}</b>${tick(x.sel.has(y.p.id))}</button>`).join("")}</div>
    <div class="stick"><button class="btn pri" id="psend" data-a="psend" ${x.pic?"":"disabled"}>${!n?"Choose at least one":x.pic?shareName(n):"Making the picture…"}</button>${n?`<button class="btn" data-a="psapp">Send to the friends app instead</button>`:""}</div>`; },
  people(){ return shHead("Players","Tap a name to change it.")+rows(S.players.map(p=>li("editp",p.id,`<span class="cut">${esc(p.name)}</span>`)).join("")); },
  player(x){ const p=S.players.find(q=>q.id===x.id); x.name??=p?.name??""; if(p) x.ti??=p.t||"";
    return shHead(p?"Edit player":U.view==="players"?"Add a name":"Add a player")+(p||U.view!=="setup"?"":`<div id="before">${before()}</div>`)+`<div class="who" style="margin-top:12px"><button class="cam" id="sface" data-a="sheetphoto" aria-label="Photo for this name">${sheetFace(x)}</button><input class="txt" id="pname" maxlength="${NAMEMAX}" placeholder="Name" aria-label="Name" autocapitalize="words" autocomplete="off" value="${esc(x.name)}"></div><p class="bad sm" style="min-height:26px;padding-top:4px" role="alert">${x.err||""}</p>${p?`${(h=>h&&h.first?`<p class="dim sm" style="margin-bottom:14px">Joined ${longDay(joinT(h))}. Last played ${ago(h.last)}.</p>`:"")(played().find(y=>y.p===p))}<p class="lab" style="margin-top:0">King or Queen? For the funny titles</p><div class="chips" style="margin-bottom:20px">${Object.entries({k:"King",q:"Queen","":"Neither"}).map(([k,v])=>`<button data-a="crown" data-v="${k}" aria-pressed="${x.ti===k}">${v}</button>`).join("")}</div>`:""}<button class="btn pri" data-a="savep">${p?"Save":U.view==="players"?"Add name":"Add player"}</button>${p?"":`<button class="btn" data-a="close">Done</button><p class="dim sm" id="padded" role="status" style="margin-top:14px;overflow-wrap:anywhere">${playing()}</p>`}${p?`<button class="btn bad" style="background:none" data-a="delp">Remove from the player list</button>`:""}`; },
  join(x){ const g=G(),st=replay(g),rest=saved(g.players.map(q=>q.id)),sh=g.mode==="shared"; x.name??=""; x.ph??=sh?g.rounds.length+1:1; x.pts??=0;
    if(g.players.length>=MAXP) return shHead("Add a player")+`<p class="dim">This game already has ${MAXP} players.</p>`;
    return shHead("Add a player",`Joins now, in round ${g.rounds.length+1}. The time is saved too.`)+`<div class="who" style="margin-top:14px"><button class="cam" id="sface" data-a="sheetphoto" aria-label="Photo for this name">${sheetFace(x)}</button><input class="txt" id="pname" maxlength="${NAMEMAX}" placeholder="Name" aria-label="Name" autocapitalize="words" autocomplete="off" value="${esc(x.name)}"></div>
    <div style="height:10px"></div>${nameChips(rest,"jname",x.name)}<p class="bad sm" style="padding-top:4px" role="alert">${x.err||""}</p>
    <div class="row" style="align-items:flex-start"><div class="grow"><span class="lab">${sh?"Phase":"Starts on phase"}</span>${sh?`<b>${x.ph}, same as everyone</b>`:`<div class="step"><button data-a="jph" data-v="-1" aria-label="Phase down">−</button><input value="${x.ph}" readonly tabindex="-1" aria-label="Starting phase"><button data-a="jph" data-v="1" aria-label="Phase up">+</button></div>`}</div><div class="grow"><span class="lab">Starts with points</span><div class="step"><button data-a="jpt" data-v="-5" aria-label="Minus 5 points">−</button><input id="jpts" inputmode="numeric" maxlength="4" value="${x.pts}" aria-label="Starting points"><button data-a="jpt" data-v="5" aria-label="Plus 5 points">+</button></div></div></div>
    ${g.rounds.length?`<div class="chips" style="margin:12px 0 20px"><button data-a="jlast" aria-pressed="false">Same as last place: Phase ${Math.min(10,st.ph[ranks(st).order.at(-1)]+1)}, ${st.tot[ranks(st).order.at(-1)]} points</button></div>`:`<div style="height:20px"></div>`}<button class="btn pri" data-a="joinok">Join the game</button>`; },
  past(){ return shHead("Add games from text","Paste the text of one game, or of many. You see the details before anything is saved.")+`<textarea class="txt" id="pgame" rows="5" style="margin-top:12px;resize:none" aria-label="Text of the games" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><p class="bad sm" style="min-height:26px;padding-top:4px" role="alert"></p>${navigator.clipboard?.readText?`<button class="btn pri" data-a="pastego">Paste and check</button><button class="btn" data-a="pastok">Check the text</button>`:`<button class="btn pri" data-a="pastok">Check the text</button>`}`; },
  astext(x){ return shHead("This game as text","Send it to a friend. In their app: History, then Add games from text. Names and ranking come along.")+`<textarea class="txt" id="gtext" rows="6" readonly style="margin:12px 0 16px;resize:none;font-size:16px" aria-label="Game text">${esc(gameText(S.games.find(g=>g.id===x.v)))}</textarea><button class="btn pri" data-a="copyt">Copy</button>${navigator.share?`<button class="btn" data-a="sendt">Share</button>`:""}`; },
  photo(x){ const p=S.players.find(q=>q.id===x.id); return shHead(esc(p.name))+`<img class="bigface" src="${p.photo}" alt="Photo of ${esc(p.name)}"><button class="btn pri" data-a="newphoto" data-v="${p.id}">Change the photo</button><button class="btn bad" data-a="nophoto" data-v="${p.id}">Remove the photo</button>`; },
  menu(){ return shHead("Settings")+rows(li("backup","","Save a backup")+li("restore","","Restore a backup"))+`<p class="dim sm" style="margin-top:14px">${ON?"This is the Creator app: games are kept on this device, and a copy is online.":"This is the Play app: games are kept only on this device."} A backup is a file you can store or move to another phone.</p><button class="btn" style="margin-top:16px" data-a="update">Check for updates<span class="dim sm" style="font-weight:500;margin-left:10px">You have version ${VER}</span></button>${!ON&&(S.games.length||S.players.length)?`<button class="btn bad" data-a="wipe">Delete all my data</button>`:""}`; },
  ask(x){ return `<h2 style="margin:10px 0 6px">${x.title}</h2><p class="dim" style="margin-bottom:18px">${x.text}</p>${x.alt?`<button class="btn pri" data-a="alt">${x.alt}</button>`:""}<button class="btn ${x.bad?"bad":"pri"}" data-a="yes">${x.yes}</button><button class="btn" data-a="close">${x.no||"Cancel"}</button>`; }
};
const ask=o=>openSheet("ask",o);
// Names are letters only, of any language, with spaces between words. A name saved earlier may keep what it has until it is changed
const NOTL=/[^\p{L}\p{M} ]/gu, LETTERS="Only letters, please";
// No two players with the same name: capitals, accents and spaces don't make it a different one
const key=s=>s.normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200d\ufeff]/g,"").replace(/\s+/g,"").toLowerCase(), tidy=s=>s.replace(/\s+/g," ").trim();
// Every word of a name starts with a big letter; the other letters stay as typed (KB, MaryAnn). Old names with signs in them are left alone
const big=s=>s.search(NOTL)>=0?s:s.replace(/(^| )(\p{L})/gu,(m,a,b)=>{ const c=b.toUpperCase(); return a+(c.length===b.length?c:b); });
const nameErr=(n,id)=>{ if(!key(n)) return "Enter a name"; if(n.search(NOTL)>=0&&!S.players.some(p=>p.id===id&&p.name===n)) return LETTERS; const p=S.players.find(p=>p.id!==id&&key(p.name)===key(n)); return p?`${esc(p.name)} is already ${!id&&U.view==="setup"?"in this game":"on the list"}`:""; };
const playing=()=>{if(U.view!=="setup") return S.players.length?`${plural(S.players.length,"name")} saved`:""; const s=U.setup.sel;return s.length?`${plural(s.length,"player")} chosen: ${esc(names(s.map(id=>S.players.find(p=>p.id===id).name)))}`:"";};
function nextName(msg,typed){ U.sheet.err=""; if(typed){ U.sheet.photo=null; U.sheet.name=""; $("#sface").innerHTML=sheetFace(U.sheet); } $("#sheet [role=alert]").textContent=""; $("#padded").innerHTML=msg; if(typed){ const f=$("#pname"); U.sheet.name=f.value=""; f.placeholder="Next name"; f.focus(); } }
function newPlayer(name){ name=big(name); const p={id:uid(),name,pl:free(S.players.map(q=>q.pl),S.players.length%8)}; S.players.push(p); return p; }

// ───────── Actions ─────────
const redraw=()=>{save();render();};
const A={
  close:closeSheet, tab:v=>{ U.sh=null; if(v==="watch"&&lvCode()) return location.assign("live.html?live&play#b="+lvCode()); if(PLAY&&v==="home"){ if(U.view==="result") v="watch"; else if(sameCopy()) return location.assign("friends.html"); } go(v); },
  // Share tab
  shg(v){ const a=done(); U.sh.g=new Set(v==="all"?a.map(g=>g.id):v==="last"?[a[0].id]:[]); render(); },
  shpic(v){ U.sh.pic=!!v; render(); },
  shgame(v){ const s=U.sh.g; s.delete(v)||s.add(v); render(); },
  shp(v){ if(inGames().has(v)) return toast(`${S.players.find(p=>p.id===v).name} played in a chosen game, so comes along`); const s=U.sh.p; s.delete(v)||s.add(v); render(); },
  // Online
  async onlink(){ if(!ON) return; const url=new URL("friends.html",location.href).href+"#b="+ON.id; push(); return sendUrl("Phase 10: Scores",url); },
  watch(){ go("watch"); },
  // Play app only: everything on this phone, and the live game online. Never when logged in (the creator)
  wipe(){ if(GUEST||ON) return; const n=[S.games.length?plural(S.games.length,"game"):"",S.players.length?plural(S.players.length,"player"):""].filter(Boolean).join(" and ");
    ask({title:"Delete all your data?",text:`Your ${n}, with all photos, are deleted from this phone, locked games too. A game you share live is taken offline. A backup is the only way to get them back.`,alt:"Save a backup first",altFn:()=>A.backup(),yes:"Delete everything",bad:true,fn(){
      ask({title:"Are you really sure?",text:"This can't be undone.",yes:"Yes, delete everything",bad:true,async fn(){ if(ON) return; const v=LV; LV=null; clearTimeout(lvT); render();
        if(v) try{ for(let i=0;lvBusy&&i<100;i++) await new Promise(f=>setTimeout(f,200)); await dropLive(v); }catch(e){ LV??=v; return toast("Nothing is deleted: your live game can't be taken offline now. Check your internet and try again"); }
        lvSent=""; [KEY,LVKEY,MEKEY,BK,OWN,KEY+".dev",KEY+".damaged"].forEach(k=>localStorage.removeItem(k)); S={v:2,players:[],games:[]}; ownNow=false; U.sh=U.setup=null; U.sf=undefined; go("home",{gid:null}); toast("Everything is deleted"); }}); }}); },
  // Watch app: only what this phone keeps. The scores themselves belong to who sent the link
  forget(){ if(!GUEST) return; ask({title:"Remove from this phone?",text:"All scores the Watch app saved on this phone are removed. Nothing changes for the person who sent them, and their link brings them back.",yes:"Remove",bad:true,fn(){
    ["phase10scorer.guest","phase10scorer.play"].forEach(k=>["",".made",".board",".lv"].forEach(x=>localStorage.removeItem(k+x))); history.replaceState(null,"","friends.html"); location.reload(); }}); },
  lvstop(){ ask({title:"Stop the live link?",text:"The game is deleted from the internet and the link stops working. Everything stays on this phone.",yes:"Stop it",bad:true,async fn(){ const v=LV; if(!v) return render(); LV=null; lvSent=""; localStorage.removeItem(MEKEY); render(); try{ await dropLive(v); keepLv(); toast("The live link is off"); }catch(e){ LV??=v; toast("That didn't work, it is still online. Check your internet and try again"); } }}); },
  livelink(v){ if(v) U.gid=v; const url=liveUrl(); if(U.sheet) closeSheet(); if(!url) return GUEST?undefined:startLive(); if(!GUEST) ON?push():pushLive(); return sendUrl("Phase 10: Watch Live",url); },
  onout(){ ask({title:"Log out on this device?",text:"Your friends still see the scores that are online now, but new rounds aren't sent until you log in again.",yes:"Log out",fn(){ const me=ON; ON=null; sent=""; onMsg=""; keepOn(); render(); if(me) cloud("/auth/v1/logout?scope=local",{method:"POST",at:me.at}).catch(()=>{}); }}); },
  onstop(){ ask({title:"Take everything offline?",text:"The names, photos and scores are deleted from the internet, and the link stops working. Everything stays on this device.",yes:"Take it offline",bad:true,async fn(){ const me=ON; if(!me) return;
    try{ await cloud(`${REST}?id=eq.${me.id}`,{method:"DELETE",at:await token()}); ON=null; sent=""; onMsg=""; keepOn(); render(); toast("Everything is offline"); }catch(e){ toast("That didn't work, it is still online. Check your internet and try again"); } }}); },
  async shlink(){ let url; try{ url=new URL("friends.html"+(ON?"":"?lv="+meLv().id),location.href).href+"#s="+await packShare(shareData()); }catch(e){ return toast("The link could not be made. Try fewer games"); }
    if(navigator.share){ try{ return await navigator.share({title:"Phase 10: Scores",url}); }catch(e){ if(e.name==="AbortError") return; } }
    try{ await navigator.clipboard.writeText(url); toast("Link copied. Paste it in a message"); }catch(e){ toast("Couldn't share the link. Try again"); } },
  // Players tab, Share: groups, several or one
  pshare(){ openSheet("people2",{sel:new Set(S.players.map(p=>p.id))}); makePeople(U.sheet); },
  psg(v){ const x=U.sheet,l=played(),all=x.sel.size===l.length; if(v==="all"||v==="none") x.sel=new Set(v==="all"?l.map(y=>y.p.id):[]);
    else { const ids=l.filter(y=>cls(y)===v).map(y=>y.p.id); if(all) x.sel=new Set(ids); else { const on=ids.every(i=>x.sel.has(i)); ids.forEach(i=>on?x.sel.delete(i):x.sel.add(i)); } } makePeople(x); drawSheet(); },
  psp(v){ const x=U.sheet; x.sel.delete(v)||x.sel.add(v); makePeople(x); drawSheet(); },
  psend(){ const x=U.sheet; if(x.pic) giveFile(x.pic,"Phase 10 players.png","Phase 10 players"); },
  psapp(){ const s=U.sheet.sel; U.sh={g:new Set(done().filter(g=>g.players.some(p=>s.has(p.id))).map(g=>g.id)),p:new Set(s),pic:true}; go("share"); }, sheet(v){
    if(v==="endq") return ask({title:"End the game now?",text:"The player with the most phases wins. Fewer points breaks a tie.",yes:"End game",fn(){const g=G();g.ended=true;stopClock(g);g.draft=newLine(g);save();go("result");}});
    // A FINISHED game is only taken off the home screen: history and stats keep it, with its date, times and every round
    if(v==="delq"&&G().lock) return toast("This game is locked. Unlock it first");
    if(v==="delq"&&finished(G())) return ask({title:"Take it off the home screen?",text:"History and stats keep it, with its date, times and every round.",yes:"Take it off",fn(){G().hidden=true;save();go("history",{gid:null});toast("Kept in history and stats");}});
    if(v==="delq") return ask({title:"Delete this game?",text:"It isn't finished, so all its rounds are removed. This can't be undone.",yes:"Delete game",bad:true,fn(){S.games=S.games.filter(g=>g.id!==U.gid);save();go("home",{gid:null});}});
    openSheet(v); },
  alt(){ const f=U.sheet.altFn; U.sheet=null; drawSheet(); f(); },
  yes(){ const f=U.sheet.fn; U.sheet=null; drawSheet(); f(); },
  new(){ const l=byDate([...S.games])[0],sel=l?l.players.map(p=>p.id).filter(id=>S.players.some(p=>p.id===id)).sort((a,b)=>seat(a)-seat(b)):[]; U.setup={sel,show:l&&sel.length?[...sel]:S.players.map(p=>p.id),track:true,first:sel[0]??null,mode:"classic",set:"std",phases:[...STD]}; go("setup"); if(!S.players.length) openSheet("player"); },
  pick(v){ const u=U.setup,s=u.sel,k=s.indexOf(v); if(k>=0)s.splice(k,1); else if(s.length>=MAXP) return toast(`Up to ${MAXP} players`); else s.push(v); if(!s.includes(u.first)) u.first=s[0]??null; render(); },
  // Trash bin on New game: only off this game's list. The player, wins and photo stay in Players, so an Undo is enough
  offlist(v){ const u=U.setup,was={sel:[...u.sel],show:[...u.show],first:u.first}; u.sel=u.sel.filter(x=>x!==v); u.show=u.show.filter(x=>x!==v); if(u.first===v) u.first=u.sel[0]??null; render();
    toast(`${S.players.find(p=>p.id===v).name} is off this game`,"Undo",()=>{ if(U.setup===u&&U.view==="setup"){ Object.assign(u,was); render(); } }); },
  first(v){ U.setup.track=!!v; if(v) U.setup.first=v; render(); }, mode(v){ U.setup.mode=v; render(); }, more(){ U.setup.more=!U.setup.more; render(); },
  set(v){ const u=U.setup; if(v==="std") u.phases=[...STD]; if(v==="mix"){ const a=[...STD]; for(let i=9;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} u.phases=a; } u.set=v; render(); },
  start(){ const u=U.setup,used=[]; if(u.sel.length<2) return toast("Choose at least 2 players"); const ps=u.sel.map(id=>{const p=S.players.find(q=>q.id===id),pl=free(used,p.pl);used.push(pl);return {id,name:p.name,pl};});
    toLine(ps,{mode:u.mode,phases:u.phases.map((p,i)=>p.trim()||STD[i]),track:u.track,first:Math.max(0,u.sel.indexOf(u.first))}); },
  letsgo(){ const x=U.intro; if(!x) return; U.intro=null; begin(x.ps,x.o); }, unline(){ const x=U.intro; U.intro=null; go(x.back,{gid:x.gid}); },
  again(v){ const g=S.games.find(x=>x.id===v); toLine(g.players.map(({id,name,pl})=>({id,name,pl})),{mode:g.mode,phases:[...g.phases],track:g.track,first:dealer(g)}); },
  resume:v=>go("game",{gid:v}), open:v=>go("result",{gid:v}),
  // ✓ or ✗; tapping the one already picked clears it again
  mk(v){ const [i,x]=v.split(",").map(Number),e=draft()[i],on=x?e.done:missed(e); e.auto=false;
    if(on){ e.done=false; e.man=false; } else { e.done=!!x; e.man=true; } if(!e.done&&e.pts===0) e.pts=null; patch(i); },
  aw(v){ const [i,b]=v.split(",").map(Number),e=draft()[i],row=$("#aw"+i),on=!((e.aw||0)&b); e.aw=(e.aw||0)^b; save();
    row.querySelector(`[data-v="${v}"]`).setAttribute("aria-pressed",on); row.querySelector(".awt").textContent=awText(e); },
  nud(v){ const [i,d]=v.split(",").map(Number),e=draft()[i]; setPts(e,(e.pts||0)+d); patch(i); },
  pause(){ const g=G(); if(g.paused) runClock(g); else g.paused=Date.now(); save(); U.sheet?closeSheet():$("#clock").textContent=clockText(g); },
  submit(){
    const d=draft(),bad=(i,t)=>{const s=$("#s"+i);s.scrollIntoView({block:"center"});s.focus({preventScroll:true});toast(t);};
    const zs=zeros(); if(zs.length>1) return bad(zs[1],`${names(zs.map(i=>G().players[i].name))} ${zs.length>2?"all":"both"} have 0. Only the player who went out has 0, so fix the ${zs.length>2?"others":"other score"}`);
    const b=blanks(),o=outBlank();
    if(b.length>1) return bad(b[0],`Only the player who went out can be left blank. Add scores for ${names(b.map(i=>G().players[i].name))}`);
    if(b.length&&o<0) return bad(b[0],`Add a score for ${G().players[b[0]].name}`);
    if(o>=0) setPts(d[o],0);   // the one blank = went out: 0 points, phase made
    const f5=d.findIndex(e=>e&&e.pts%5); if(f5>=0) return bad(f5,"Card points always end in 0 or 5");
    const u=undecided(); if(u.length) return bad(u[0],`Tap ✓ or ✗ for ${names(u.map(i=>G().players[i].name))}. At 50 or more the score can't tell`);
    if(noOut()) return bad(d.findIndex(e=>e),"Nobody has 0 points. The round ends when someone goes out, so give that player 0");
    const put=U.edit?saveFix:saveRound;
    d.some(e=>e&&e.pts===0)?put():ask({title:"Nobody has 0 points",text:"A round normally ends when one player has no cards left. Save it anyway?",yes:"Save anyway",no:"Go back",fn:put});
  },
  undo(){ const g=G(),k=g.rounds.length-1; g.draft=g.rounds.pop(); g.rt.pop(); for(const x in g.ov) if(+x>k) delete g.ov[x]; if(g.endAt) runClock(g); save(); go("game"); toast(`Round ${k+1} is open again`); },
  reopen(){ const g=G(); g.ended=false; g.hidden=false; runClock(g); save(); go("game"); },
  unhide(){ G().hidden=false; save(); closeSheet(); toast("Back on the home screen"); },
  sf(v){ const [k,x]=v.split(":"); U.sf[k]=x; render(); }, pbo(v){ U.sf.open[v]=!U.sf.open[v]; render(); },
  fix(k){ const d=structuredClone(G().rounds[+k]); d.forEach(e=>{ if(e) e.man=true; }); go("game",{edit:{k:+k,draft:d}}); }, editoff(){ go(finished(G())?"result":"game"); },
  deal(v){ const g=G(); g.track=+v>=0; if(g.track) g.ov[g.rounds.length]=+v; save(); closeSheet(); },
  // Players tab: tapping a name only shows its trash bin; tapping again hides it
  bin(v){ U.bin=U.bin===v?null:v; render(); },
  editp(v){ openSheet("player",{id:v}); },
  savep(){ const x=U.sheet,n=big(tidy(x.name)),st=U.view==="setup",old=!x.id&&st&&S.players.find(p=>key(p.name)===key(n));
    if(old&&!U.setup.sel.includes(old.id)){ if(x.photo) givePhoto(old,x.photo); return A.addp(old.id,true); }   // typed a name that is already saved: just add that player
    if(x.err=nameErr(n,x.id)) return drawSheet();
    if(x.id){ const me=S.players.find(q=>q.id===x.id); me.name=n; if(x.ti) me.t=x.ti; else delete me.t; if(x.photo) givePhoto(me,x.photo); S.games.forEach(g=>g.players.forEach(q=>{ if(q.id===x.id) q.name=n; })); }
    else { // The pop-up stays open for the next name. Only its text changes, so the iPhone keyboard stays up too
      const p=newPlayer(n); if(x.photo) givePhoto(p,x.photo); if(st) return A.addp(p.id,true); save(); $("#app").innerHTML=players(); nextName(playing(),true); return; }
    save(); closeSheet(); if(U.view==="result") makePoster(); },
  // A locked game has no delete button anywhere, and is refused here too
  lock(v){ const g=S.games.find(x=>x.id===v); if(g.lock) delete g.lock; else g.lock=true; if(U.sheet) closeSheet(); redraw(); toast(g.lock?"Locked. It can't be deleted":"Unlocked"); },
  delg(v){ const g=S.games.find(x=>x.id===v),no="Keep the game"; if(g.lock) return toast("This game is locked. Unlock it first");
    ask({title:"Delete this game?",text:`${esc(names(winners(g).map(i=>g.players[i].name)))} won on ${longDay(g.start)}. It leaves history and stats, and the ranking changes.`,yes:"Delete game",bad:true,no,fn(){
      ask({title:"Are you really sure?",text:"All its rounds are removed forever. This can't be undone.",yes:"Yes, delete it",bad:true,no,fn(){ if(g.lock) return; S.games=S.games.filter(x=>x!==g); save(); if(U.view==="history") render(); else go("history",{gid:null}); toast("Game deleted"); }}); }}); },
  pastok(){ let r; try{ r=readGames($("#pgame").value); }catch(e){ $("#sheet [role=alert]").textContent=e.message; return; }
    const g=r.n[0],w=winners(g),st=replay(g),many=r.n.length>1,nn=[...new Map(r.n.flatMap(x=>x.players).filter(p=>!S.players.some(q=>key(q.name)===key(p.name))).map(p=>[key(p.name),p.name])).values()],dd=r.n.map(x=>x.start).sort((a,b)=>a-b);
    const what=many?`${plural(r.n.length,"game")}, from ${longDay(dd[0])} to ${longDay(dd.at(-1))}.`:`${day(g.start,{weekday:"long",day:"numeric",month:"long",year:"numeric"})}, ${plural(g.rounds.length,"round")}.<br>${g.players.map((p,i)=>`${esc(p.name)} ${st.tot[i]}`).join(", ")}.<br>${esc(names(w.map(i=>g.players[i].name)))} ${w.length>1?"tied":"won"}.`;
    ask({title:many?"Add these games?":"Add this game?",text:`${what}${r.old?`<br>${plural(r.old,"other game")} ${r.old>1?"are":"is"} already saved.`:""}${nn.length?`<br>New ${nn.length>1?"names":"name"}: ${esc(names(nn))}.`:""}<br>The ranking updates by itself.`,yes:"Add to history",fn(){
      r.n.forEach(x=>{ x.players.forEach(q=>{ const p=S.players.find(y=>key(y.name)===key(q.name))||newPlayer(q.name); q.id=p.id; q.name=p.name; if(q.t&&!p.t) p.t=q.t; delete q.t; }); S.games.push(x); }); save(); go("history",{gid:null}); toast(many?`${r.n.length} games added`:"Game added"); }}); },
  astext(v){ openSheet("astext",{v}); },
  async copyt(){ const t=$("#gtext"); let ok=false; try{ await navigator.clipboard.writeText(t.value); ok=true; }catch(e){ t.focus(); t.select(); try{ ok=document.execCommand("copy"); }catch(_){} } closeSheet(); toast(ok?"Copied. Paste it anywhere":"Couldn't copy. Hold the text and copy it"); },
  async sendt(){ try{ await navigator.share({text:$("#gtext").value}); }catch(e){ if(e.name!=="AbortError") toast("Sharing didn't work. Copy it instead"); } },
  // Player photos: the phone offers the camera or the photo library. Kept small, on this device and in backups, never in shared game text
  update(){ closeSheet(); fresh(true); },
  photo(v){ S.players.find(p=>p.id===v).photo?openSheet("photo",{id:v}):A.newphoto(v); },
  newphoto(v){ pickPhoto(d=>{ const p=S.players.find(q=>q.id===v); if(!p||!givePhoto(p,d)) return; if(U.sheet) closeSheet(); if(["players","game","setup"].includes(U.view)) render(); toast("Photo saved"); }); },
  // The circle beside the name box (add, edit, join): the photo waits in the pop-up until the name is saved
  sheetphoto(){ const x=U.sheet; pickPhoto(d=>{ if(U.sheet!==x) return; x.photo=d; $("#sface").innerHTML=sheetFace(x); $("#pname").focus({preventScroll:true}); }); },
  nophoto(v){ const p=S.players.find(q=>q.id===v); ask({title:"Remove this photo?",text:`${esc(p.name)} stays in your list, only the photo goes.`,yes:"Remove the photo",bad:true,no:"Keep it",fn(){ delete p.photo; redraw(); toast("Photo removed"); }}); },
  crown(v){ U.sheet.ti=v; drawSheet(); },
  // Put a saved player in this game
  addp(id,typed){ const u=U.setup,full=u.sel.length>=MAXP; if(!full){ u.sel.push(id); if(!u.show.includes(id)) u.show.push(id); u.first??=id; }
    save(); $("#app").innerHTML=setup(); $("#before").innerHTML=before(); nextName((full?`${esc(S.players.find(p=>p.id===id).name)} is saved, but this game already has ${MAXP} players.<br>`:"")+playing(),typed===true); },
  delp(v){ bubOff(); const id=v||U.sheet.id,nm=S.players.find(p=>p.id===id).name; ask({title:`Remove ${esc(nm)}?`,text:"The name leaves your player list. Past games keep their name and scores.",yes:"Remove",bad:true,no:`Keep ${esc(nm)}`,fn(){ ask({title:"Are you really sure?",text:`${esc(nm)}'s title, wins and rounds won leave the Players tab. This can't be undone.`,yes:`Yes, remove ${esc(nm)}`,bad:true,no:`Keep ${esc(nm)}`,fn(){ S.players=S.players.filter(p=>p.id!==id); const u=U.setup; if(u){ u.sel=u.sel.filter(x=>x!==id); if(u.first===id) u.first=u.sel[0]??null; } U.bin=null; redraw(); }}); }}); },
  jname(v){ U.sheet.name=S.players.find(p=>p.id===v).name; U.sheet.err=""; drawSheet(); },
  jph(v){ const x=U.sheet; x.ph=Math.max(1,Math.min(10,x.ph+ +v)); drawSheet(); }, jpt(v){ const x=U.sheet; x.pts=Math.max(0,Math.min(9999,x.pts+ +v)); drawSheet(); },
  jlast(){ const st=replay(G()),i=ranks(st).order.at(-1),x=U.sheet; if(G().mode!=="shared") x.ph=Math.min(10,st.ph[i]+1); x.pts=st.tot[i]; drawSheet(); },
  joinok(){ const g=G(),x=U.sheet,n=big(tidy(x.name)); let p=S.players.find(q=>key(q.name)===key(n));
    x.err=!key(n)?"Enter a name":!p&&n.search(NOTL)>=0?LETTERS:p&&g.players.some(q=>q.id===p.id)?`${esc(p.name)} is already playing`:x.pts%5?"Points must end in 0 or 5":""; if(x.err) return drawSheet();
    p??=newPlayer(n); if(x.photo) givePhoto(p,x.photo); g.players.push({id:p.id,name:p.name,pl:free(g.players.map(q=>q.pl),p.pl),join:{k:g.rounds.length,t:Date.now(),ph:x.ph,pts:x.pts}}); g.rounds.forEach(r=>r.push(null)); g.draft.push(blank());
    save(); closeSheet(); toast(`${p.name} joined in round ${g.rounds.length+1}`); },
  share(){ if(!poster||poster.id!==U.gid) return toast("Making the picture, tap again in a second"); giveFile(poster.b,`Phase 10 ${new Date(G().start).toISOString().slice(0,10)}.png`,"Phase 10 result"); },
  async backup(){ if(await giveFile(new Blob([JSON.stringify(S)],{type:"application/json"}),`phase-10-scorer-${new Date().toISOString().slice(0,10)}.json`,"Phase 10 Scorer backup")){ backedUp(); toast("Backup ready"); } },
  restore(){ const f=document.createElement("input"); f.type="file"; f.accept=".json,application/json"; f.onchange=async()=>{ try{ const raw=JSON.parse(await f.files[0].text()),d=clean(raw); if(raw.share) return toast("That file is for the friends app. It can't be restored here");
    ask({title:"Replace everything on this device?",text:`The backup has ${plural(d.games.length,"game")} and ${plural(d.players.length,"player")}. It replaces what is saved here now.${S.games.some(g=>g.lock)?" Your locked games stay.":""}`,yes:"Replace",fn(){ const L=S.games.filter(g=>g.lock); d.games=[...d.games.filter(g=>!L.some(x=>x.id===g.id)),...L]; S.players.forEach(p=>{ if(L.some(g=>g.players.some(q=>q.id===p.id))&&!d.players.some(q=>q.id===p.id||key(q.name)===key(p.name))) d.players.push(p); }); S=d; save(); backedUp(); go("home",{gid:null}); toast("Backup restored"); }}); }catch(e){ toast("That file isn't a Phase 10 Scorer backup"); } }; f.click(); }
};
function toLine(ps,o){ go("lineup",{intro:{ps,o,back:U.view,gid:U.gid}}); }
function begin(ps,o){ const g={id:uid(),start:Date.now(),endAt:null,ended:false,paused:null,off:0,...o,players:ps,ov:{},rounds:[],rt:[],draft:ps.map(blank)}; S.games.push(g); save(); go("game",{gid:g.id}); }
function saveRound(){
  const g=G(); if(g.paused) runClock(g); g.rounds.push(g.draft); g.rt.push(elapsed(g)); g.draft=newLine(g); const over=finished(g); if(over) stopClock(g); save(); go(over?"result":"game");
  toast(over?"Game over":`Round ${g.rounds.length} saved`,"Undo",()=>{ if(S.games.includes(g)){ U.gid=g.id; A.undo(); } });
}
// Ask the phone for a picture (camera or library), then hand it over as a small square
function pickPhoto(fn){ $("#pick")?.remove(); const f=document.createElement("input"); f.type="file"; f.accept="image/*"; f.id="pick"; f.hidden=true; document.body.append(f);
  f.oncancel=()=>f.remove();
  f.onchange=async()=>{ const file=f.files[0]; f.remove(); if(!file) return; let im; try{ im=await loadPic(file); }catch(e){ return toast("That picture can't be used. Try another one"); } cropper(im,fn); }; f.click(); }
// Puts a photo on a player, unless this device has no room for it
function givePhoto(p,d){ const old=p.photo; p.photo=d; try{ localStorage.setItem(KEY,JSON.stringify(S)); return true; }catch(e){ if(old) p.photo=old; else delete p.photo; toast("No space left for more photos on this device"); return false; } }
// The picture on a canvas, turned the right way up and at most 1400 dots wide or high, so moving it stays smooth
async function loadPic(file){ const u=URL.createObjectURL(file); try{ const im=new Image(); im.src=u; await im.decode(); const w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,1400/Math.max(w,h)),c=document.createElement("canvas"); if(!w||!h) throw 0; c.width=Math.max(1,Math.round(w*k)); c.height=Math.max(1,Math.round(h*k)); const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.imageSmoothingQuality="high"; x.drawImage(im,0,0,c.width,c.height); return c; }finally{ URL.revokeObjectURL(u); } }
// Photo editor: drag the picture, pinch or slide to zoom, turn it. What is inside the circle becomes a small square JPEG (about 15 KB)
function cropper(cv,fn){
  $("#crop")?.remove(); document.activeElement?.blur?.(); const el=document.createElement("div"); el.id="crop"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Place the photo");
  el.innerHTML=`<h2>Place the photo</h2><p class="dim sm">Drag to move it. Pinch or use the slider to zoom.</p><div id="stage"><i></i></div><div class="row"><input type="range" id="czoom" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><button class="shb" id="cturn">Turn</button></div><button class="btn pri" id="cropok">Use this photo</button><button class="btn" id="cropno">Cancel</button>`;
  document.body.append(el); document.body.style.overflow="hidden"; const st=$("#stage"),zo=$("#czoom"),V=()=>st.clientWidth||300; let z=1,x=0,y=0; const P=new Map();
  const base=()=>V()/Math.min(cv.width,cv.height), draw=()=>{ const k=base()*z,mx=Math.max(0,(cv.width*k-V())/2),my=Math.max(0,(cv.height*k-V())/2); x=Math.min(mx,Math.max(-mx,x)); y=Math.min(my,Math.max(-my,y)); cv.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px) scale(${k})`; zo.value=z; };
  const zoom=(n,px=0,py=0)=>{ n=Math.min(4,Math.max(1,n)); x=px-(px-x)*n/z; y=py-(py-y)*n/z; z=n; draw(); };   // the spot under the fingers stays where it is
  const mid=()=>{ const q=[...P.values()],r=st.getBoundingClientRect(),m=q.reduce((a,b)=>[a[0]+b[0]/q.length,a[1]+b[1]/q.length],[0,0]); return [m[0]-r.left-r.width/2,m[1]-r.top-r.height/2,q.length>1?Math.hypot(q[0][0]-q[1][0],q[0][1]-q[1][1]):0]; };
  st.onpointerdown=e=>{ if(P.size>1) return; P.set(e.pointerId,[e.clientX,e.clientY]); try{ st.setPointerCapture(e.pointerId); }catch(_){} e.preventDefault(); };
  st.onpointermove=e=>{ if(!P.has(e.pointerId)) return; const a=mid(); P.set(e.pointerId,[e.clientX,e.clientY]); const b=mid(); x+=b[0]-a[0]; y+=b[1]-a[1]; a[2]>10&&b[2]>10?zoom(z*b[2]/a[2],b[0],b[1]):draw(); };
  st.onpointerup=st.onpointercancel=st.onlostpointercapture=e=>P.delete(e.pointerId);
  st.addEventListener("wheel",e=>{ e.preventDefault(); const r=st.getBoundingClientRect(); zoom(z*Math.exp(-e.deltaY/500),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2); },{passive:false});
  zo.oninput=()=>zoom(+zo.value);
  $("#cturn").onclick=()=>{ const c=document.createElement("canvas"); c.width=cv.height; c.height=cv.width; const g=c.getContext("2d"); g.translate(c.width,0); g.rotate(Math.PI/2); g.drawImage(cv,0,0); cv.replaceWith(c); cv=c; [x,y]=[-y,x]; draw(); };
  const shut=()=>{ el.remove(); removeEventListener("resize",draw); document.removeEventListener("keydown",esc_,true); document.body.style.overflow=U.sheet?"hidden":""; }, esc_=e=>{ if(e.key==="Escape"){ e.preventDefault(); e.stopImmediatePropagation(); shut(); } };
  $("#cropno").onclick=shut; $("#cropok").onclick=()=>{ const k=base()*z,n=V()/k,c=document.createElement("canvas"); c.width=c.height=240; const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,240,240); g.imageSmoothingQuality="high"; g.drawImage(cv,cv.width/2-x/k-n/2,cv.height/2-y/k-n/2,n,n,0,0,240,240); const d=c.toDataURL("image/jpeg",.82); shut(); fn(d); };
  addEventListener("resize",draw); document.addEventListener("keydown",esc_,true); st.prepend(cv); draw(); $("#cropok").focus({preventScroll:true});
}
// ───────── Games as text, to share and to add ─────────
// P10|2026-01-31|Name, Name|45x 0 20v|... = date, names, then one part a round. v = phase made, x = not made (0 always makes it),
// a1 to a3 behind it = AWs used, - = had not joined yet. Extra parts, all optional: i:game id · t:start hhmm,total seconds,clock at the end of each round ·
// m:shared · c:k, q or - for each player (King, Queen) · j:player/round joined after/phase/points/seconds
function gameText(g){
  const p2=x=>String(x).padStart(2,"0"),d=new Date(g.start),sec=x=>x==null?"-":Math.round(x/1000),J=g.players.map((p,i)=>p.join?`j:${i}/${p.join.k}/${p.join.ph}/${p.join.pts}/${Math.max(0,sec(p.join.t-g.start))}`:"").filter(Boolean),
    c=g.players.map(p=>S.players.find(x=>x.id===p.id)?.t||"-");
  return ["P10",`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,g.players.map(p=>p.name).join(","),...g.rounds.map(r=>r.map(e=>e?e.pts+(e.done?"v":"x")+(e.aw?"a"+e.aw:""):"-").join(" ")),
    "i:"+g.id,...(g.nt?[]:["t:"+[p2(d.getHours())+p2(d.getMinutes()),sec(elapsed(g)),...g.rounds.map((_,k)=>sec(g.rt[k]))].join(",")]),...(g.mode==="shared"?["m:shared"]:[]),...(c.some(x=>x!=="-")?["c:"+c.join("")]:[]),...J].join("|");
}
const sig=x=>x.players.map(p=>key(p.name))+"|"+x.rounds.map(r=>r.map(e=>e?e.pts:"")).join("|"), haveGame=g=>S.games.some(x=>x.id===g.id||sig(x)===sig(g));
function readGame(t){
  const no=m=>{ throw new Error(m); },all=t.split("|").map(s=>s.trim()).filter(Boolean),X=all.slice(3).filter(s=>/^[itmcj]:/.test(s)),a=[...all.slice(0,3),...all.slice(3).filter(s=>!X.includes(s))],x=k=>X.find(s=>s[0]===k)?.slice(2);
  const d=(a[1]||"").match(/^(\d{4})-(\d\d)-(\d\d)$/)||no("The date is missing"),tm=x("t")?.match(/^([01]\d|2[0-3])([0-5]\d),(\d+)((?:,(?:\d+|-))*)$/),start=new Date(+d[1],d[2]-1,+d[3],tm?+tm[1]:0,tm?+tm[2]:0).getTime(); if(!(start<=Date.now())) no("The date is in the future");
  const N=(a[2]||"").split(",").map(tidy); if(N.length<2||N.length>MAXP) no(`A game needs 2 to ${MAXP} players`);
  if(N.some(n=>!key(n)||n.length>NAMEMAX||(n.search(NOTL)>=0&&!S.players.some(p=>p.name===n)))||new Set(N.map(key)).size<N.length) no("One of the names isn't right");
  const join={}; X.filter(s=>s[0]==="j").forEach(s=>{ const m=s.match(/^j:(\d)\/(\d{1,3})\/(\d{1,2})\/(\d{1,4})\/(\d+)$/); if(m) join[m[1]]={k:+m[2],ph:Math.min(10,Math.max(1,+m[3])),pts:+m[4],t:start+m[5]*1000}; });
  const rounds=a.slice(3).map((r,k)=>{ const bad=()=>no(`Round ${k+1} isn't complete`),e=r.split(/\s+/); if(e.length!==N.length) bad();
    return e.map((s,i)=>{ if(s==="-") return join[i]&&join[i].k>k?null:bad(); const m=s.match(/^(\d{1,3})([vx]?)(?:a([1-3]))?$/i); if(!m||m[1]%5) bad(); return {pts:+m[1],done:+m[1]===0||/v/i.test(m[2]),auto:false,man:true,aw:+(m[3]||0)}; }); }); if(!rounds.length) no("There are no rounds in it");
  const used=[],c=x("c")||"",players=N.map((name,i)=>{ const p=S.players.find(q=>key(q.name)===key(name)),pl=free(used,p?p.pl:used.length); used.push(pl); return {id:"",name:p?p.name:name,pl,...(/[kq]/.test(c[i]||"")?{t:c[i]}:{}),...(join[i]?{join:join[i]}:{})}; });
  const rt=tm?tm[4].split(",").slice(1):[], g={id:(x("i")||"").replace(/[^\w-]/g,"").slice(0,40)||uid(),start,endAt:start+(tm?tm[3]*1000:0),ended:false,hidden:false,...(tm?{}:{nt:true}),paused:null,off:0,mode:x("m")==="shared"?"shared":"classic",phases:[...STD],players,track:true,first:0,ov:{},rounds,rt:rounds.map((_,k)=>rt[k]&&rt[k]!=="-"?rt[k]*1000:null),draft:players.map(()=>blank())}; if(replay(g).overAt==null) g.ended=true;
  return g;
}
// One game or many: every "P10|" starts a game
function readGames(t){ const a=t.split(/(?=P10\s*\|)/i).filter(s=>/^P10\s*\|/i.test(s)); if(!a.length) throw new Error("That isn't the text of a game. It starts with P10");
  const g=a.map((s,i)=>{ try{ return readGame(s); }catch(e){ throw new Error(a.length>1?`Game ${i+1}: ${e.message}`:e.message); } }),n=g.filter((x,i)=>!haveGame(x)&&g.findIndex(y=>y.id===x.id||sig(y)===sig(x))===i); if(!n.length) throw new Error(a.length>1?"These games are already saved":"This game is already saved"); return {n,old:g.length-n.length}; }
function saveFix(){
  const g=G(),{k,draft:d}=U.edit,t={...g,rounds:g.rounds.map((r,i)=>i===k?d:r)},o=replay(t).overAt,cut=o!=null?g.rounds.length-o:0;
  const put=()=>{ const was=!!g.endAt; g.rounds=t.rounds; if(cut>0){ g.rounds=g.rounds.slice(0,o); g.rt=g.rt.slice(0,o); g.draft=newLine(g); }
    const over=finished(g); if(over){ if(!was) stopClock(g); if(cut>0&&g.rt[o-1]!=null) g.endAt=g.start+g.off+g.rt[o-1]; } else if(was) runClock(g);
    save(); go(over?"result":"game"); toast(`Round ${k+1} corrected`); };
  cut>0?ask({title:`This ends the game in round ${o}`,text:`Someone now completes Phase 10 there, so the ${plural(cut,"round")} after it will be removed.`,yes:"Save and remove",bad:true,no:"Go back",fn:put}):put();
}

// ───────── Drag to change the seat order ─────────
let drag=null;
function moveSeat(from,to){ const v=listed(),at=v.map(p=>S.players.indexOf(p)),[p]=v.splice(from,1); v.splice(to,0,p); v.forEach((q,k)=>S.players[at[k]]=q); save(); render(); }
function dragTo(){ const d=drag,n=d.rows.length,dy=Math.max(-d.i*d.h,Math.min((n-1-d.i)*d.h,d.y+scrollY-d.y0)); d.to=Math.round(d.i+dy/d.h);
  d.rows.forEach((r,j)=>r.style.transform=`translateY(${j===d.i?dy:j>d.i&&j<=d.to?-d.h:j<d.i&&j>=d.to?d.h:0}px)`); }
function dragLoop(){ if(!drag) return; const v=drag.y<90?-7:drag.y>innerHeight-130?7:0; if(v&&drag.moved){ scrollBy(0,v); dragTo(); } requestAnimationFrame(dragLoop); }
document.addEventListener("pointerdown",ev=>{ const g=ev.target.closest&&ev.target.closest(".grip"); if(!g||drag||ev.button) return; ev.preventDefault();
  const rows=[...$("#seats").children],row=g.parentElement; drag={id:ev.pointerId,rows,i:rows.indexOf(row),h:row.offsetHeight,y:ev.clientY,y0:ev.clientY+scrollY}; drag.to=drag.i;
  try{ g.setPointerCapture(ev.pointerId); }catch(e){} $("#seats").classList.add("dragging"); row.classList.add("held"); dragLoop(); });
document.addEventListener("pointermove",ev=>{ if(!drag||ev.pointerId!==drag.id) return; drag.moved=true; drag.y=ev.clientY; dragTo(); });
document.addEventListener("pointerup",ev=>{ if(!drag||ev.pointerId!==drag.id) return; const {i,to}=drag; drag=null; moveSeat(i,to); });
document.addEventListener("pointercancel",ev=>{ if(!drag||ev.pointerId!==drag.id) return; drag=null; render(); });
document.addEventListener("keydown",ev=>{ const g=ev.target.closest&&ev.target.closest(".grip"),v={ArrowUp:-1,ArrowDown:1}[ev.key]; if(!g||!v) return; ev.preventDefault();
  const id=g.dataset.id,l=listed(),i=l.findIndex(p=>p.id===id),to=i+v; if(to<0||to>=l.length) return; moveSeat(i,to); $(`.grip[data-id="${id}"]`).focus(); });

// ───────── Players tab: three ways to the trash bin ─────────
// Tap: the bin shows in the row. Press and hold: a small bin pop-up by the finger. Swipe left: part of the way shows the bin, all the way goes to delete
let sw=null, noClick=0;
const bubOff=()=>{ const b=$(".bub"); if(b) b.remove(); return !!b; };
function swEnd(){ if(!sw) return; clearTimeout(sw.t); if(sw.on){ sw.b.style.transform=""; sw.row.classList.remove("swipe","full"); } sw=null; }
function hold(){ if(!sw||U.view!=="players") return; sw.held=true; bubOff(); const p=S.players.find(q=>q.id===sw.v),R=sw.row.getBoundingClientRect(),d=document.createElement("div"); d.className="bub";
  d.innerHTML=`<button class="bad" data-a="delp" data-v="${p.id}" aria-label="Remove ${esc(p.name)}">${TRASH}<span>Remove ${esc(p.name)}</span></button>`; $("#app").append(d);
  const w=d.offsetWidth,h=d.offsetHeight; d.style.left=Math.max(12,Math.min(innerWidth-w-12,sw.x-w/2))+"px"; d.style.top=(R.top-h+12>12?R.top-h+12:R.bottom-12)+"px"; }
document.addEventListener("pointerdown",ev=>{ if(!ev.target.closest) return; if(ev.target.closest(".bub")) return; swEnd(); noClick=bubOff()?Infinity:0;
  const b=ev.target.closest(".pn"); if(b&&!GUEST&&!ev.button) sw={id:ev.pointerId,x:ev.clientX,y:ev.clientY,b,row:b.parentElement,v:b.dataset.v,dx:0,t:setTimeout(hold,500)}; });
document.addEventListener("pointermove",ev=>{ if(!sw||ev.pointerId!==sw.id||sw.held) return; const dx=ev.clientX-sw.x,dy=ev.clientY-sw.y;
  if(!sw.on){ if(Math.hypot(dx,dy)<10) return; clearTimeout(sw.t); if(Math.abs(dx)<1.5*Math.abs(dy)) return swEnd(); sw.on=true; sw.row.classList.add("swipe"); try{ sw.b.setPointerCapture(sw.id); }catch(e){} }
  sw.dx=dx; sw.b.style.transform=`translateX(${Math.min(0,dx)}px)`; sw.row.classList.toggle("full",dx<-sw.b.offsetWidth*.55); });
document.addEventListener("pointerup",ev=>{ if(!sw||ev.pointerId!==sw.id){ if(noClick===Infinity) noClick=Date.now()+400; return; } const {on,held,dx,v,row}=sw,full=row.classList.contains("full"); swEnd(); if(on||held||noClick) noClick=Date.now()+400; if(!on) return;
  if(full) A.delp(v); else if(dx<-36||dx>36){ const n=dx<0?v:U.bin===v?null:U.bin; if(n!==U.bin){ U.bin=n; render(); } } });
document.addEventListener("pointercancel",swEnd); addEventListener("scroll",bubOff,{passive:true});

// − and + on the scores: hold to keep counting by 5, faster after a second. A tap still does one step. It stops when the finger lifts or slides away, and at 0
let nh=null, nudded=0;
function nudStop(){ if(!nh) return; clearTimeout(nh.t); if(nh.n) nudded=Date.now()+400; nh.b.classList.remove("held"); nh=null; }
function nudStep(){ if(!nh||U.view!=="game"||!nh.b.isConnected) return nudStop(); const [i,d]=nh.v.split(",").map(Number),e=draft()[i]; if(!e||(d<0&&!(e.pts>0)&&nh.n)) return nudStop(); nh.n++; nh.b.classList.add("held"); A.nud(nh.v); nh.t=setTimeout(nudStep,nh.n<10?110:55); }
document.addEventListener("pointerdown",ev=>{ nudStop(); const b=ev.target.closest&&ev.target.closest('.step [data-a="nud"]'); if(!b||ev.button) return; nudded=0; nh={b,v:b.dataset.v,id:ev.pointerId,x:ev.clientX,y:ev.clientY,n:0,t:setTimeout(nudStep,400)}; });
document.addEventListener("pointermove",ev=>{ if(nh&&ev.pointerId===nh.id&&Math.hypot(ev.clientX-nh.x,ev.clientY-nh.y)>40) nudStop(); });
["pointerup","pointercancel"].forEach(k=>document.addEventListener(k,ev=>{ if(nh&&ev.pointerId===nh.id) nudStop(); })); addEventListener("blur",nudStop); document.addEventListener("visibilitychange",nudStop);
document.addEventListener("touchmove",ev=>{ if(nh&&nh.n&&ev.cancelable) ev.preventDefault(); },{passive:false});   // a finger that trembles while counting must not scroll the page
document.addEventListener("contextmenu",ev=>{ if(ev.target.closest&&ev.target.closest(".step")&&!ev.target.closest("input")) ev.preventDefault(); });
document.addEventListener("click",ev=>{ if(Date.now()<nudded&&ev.target.closest('[data-a="nud"]')){ nudded=0; return; } if(Date.now()<noClick&&ev.target.closest(".ppl")){ noClick=0; return; } if(ev.target.id==="sheet") return closeSheet(); const b=ev.target.closest("[data-a]"); if(b&&!b.disabled&&may(b.dataset.a)) A[b.dataset.a](b.dataset.v); });
document.addEventListener("input",ev=>{
  const t=ev.target;
  if(t.dataset.pts){ const i=+t.dataset.pts; t.value=t.value.replace(/\D/g,""); setPts(draft()[i],t.value===""?null:+t.value); patch(i,true); }
  if(t.id==="pname"){ // anything that isn't a letter disappears as it is typed (not while the keyboard is still composing a letter)
    const bad=!ev.isComposing&&/^(insert|$)/.test(ev.inputType||"")&&t.value.search(NOTL)>=0; if(bad){ const at=t.value.slice(0,t.selectionStart).replace(NOTL,"").length; t.value=t.value.replace(NOTL,""); t.setSelectionRange(at,at); }
    if(!ev.isComposing){ const v=big(t.value); if(v!==t.value){ const at=t.selectionStart; t.value=v; t.setSelectionRange(at,at); } }
    U.sheet.name=t.value; U.sheet.err=""; const a=$("#sheet [role=alert]"); if(a) a.textContent=bad?LETTERS:""; } if(t.id==="jpts"){ t.value=t.value.replace(/\D/g,""); U.sheet.pts=+t.value; }
  if(t.dataset.ph) U.setup.phases[+t.dataset.ph]=t.value;
});
document.addEventListener("keydown",ev=>{ if(ev.key==="Escape"&&U.sheet) closeSheet(); if(ev.key==="Enter"){ if(ev.target.id==="pname") A[U.sheet.t==="join"?"joinok":"savep"](); else if(ev.target.dataset.pts) ev.target.blur(); } });
function scrub(ev){ const c=ev.target.closest&&ev.target.closest("[data-chart]"); if(!c||(ev.type==="pointermove"&&ev.pointerType!=="mouse"&&!ev.pressure)) return;
  const b=c.getBoundingClientRect(),R=G().rounds.length,x=(ev.clientX-b.left)/b.width*330,k=Math.max(0,Math.min(R,Math.round((x-CX.l)/(CX.r-CX.l)*R))); if(k!==U.scrub){ U.scrub=k; $("#chart").innerHTML=chart(G()); } }
document.addEventListener("pointerdown",scrub); document.addEventListener("pointermove",scrub);
go("home"); openLink(); peek(); askBackup(); if(GUEST&&!location.hash) pull(); addEventListener("hashchange",openLink);
if("serviceWorker" in navigator&&location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(()=>{});
