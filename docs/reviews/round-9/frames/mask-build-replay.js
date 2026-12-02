// Open the query from the legend, paused on tick 0, then run (await compare("ox"))
// with "ox"/"lamp" on day 7, or "plain"/"pyre" on day 3. "emit" can save PNG data URLs.
async function compare(branch, emit = () => {}) {
  const g = window.__game;
  const mask = branch === 'ox' || branch === 'lamp';
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
  const tap = (code) => { key(code, true); g.step(1); key(code, false); g.step(1); };
  const at = (tick) => { const delta = tick - g.info().tick; if (delta > 0) g.step(delta); };
  const entries = [];
  const mark = label => {
    const i = g.info(), c = i.shell.play.combat, b = c.systems;
    const data = {label, tick:i.tick, room:i.room, xy:[i.player.x,i.player.y], hp:i.player.hp,
      cam:[i.cam.x,i.cam.y], state:i.player.state, attack:c.atk, masks:b.body.masks, active:b.body.maskActive,
      skill:b.body.skill, swapCd:b.body.swapCd, trail:b.trail, lamp:b.lamp, stats:c.stats, system:b.stats,
      zone:i.shell.play.zone, choice:i.shell.play.choice, boons:i.run.boons,
      enemies:i.enemies.map(e=>[e.type,e.x,e.y,e.hp,e.state])};
    entries.push(data); emit(branch+'-'+label,g.capture('final'));
  };
  at(3); g.cheat('warp','reward'); at(4); tap('KeyE'); mark('offer');
  if (branch==='pyre') {tap('ArrowLeft');tap('KeyE');}
  else if (branch==='plain') {tap('KeyE');}
  else tap('KeyE');
  at(50);
  if (mask) {
    if (branch==='lamp') tap('KeyR');
    at(54); mark('swap'); at(92); mark('idle'); tap('KeyQ'); at(108); mark('skill'); at(138); mark('after');
  } else {
    // Pin the enemy in the same approach on both branches; the attack under test is the real dash input.
    g.cheat('spawn','needle_neck',1,350,288);
    at(52); tap('ShiftLeft'); at(63); mark('dash'); at(100); mark('after'); at(160); mark('late');
  }
  return entries;
}

// Use the day 7 URL from mask-build-observations.json. "lamp" enters Lamp from Ox.
// "ox" switches to Lamp earlier, then lets the cooldown recover and enters Ox.
async function swapContact(incoming='lamp',emit=()=>{},qAt=null) {
  const g=window.__game, rows=[];
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
  const tap=code=>{key(code,true);g.step(1);key(code,false);g.step(1);};
  const at=t=>{const n=t-g.info().tick;if(n)g.step(n);};
  const mark=label=>{const i=g.info(),s=i.shell.play.combat;rows.push({label,t:i.tick,p:i.player.state,xy:[i.player.x,i.player.y],atk:s.atk,phase:s.phase,anim:i.player.anim,mask:s.systems.body.maskActive,cd:s.systems.body.swapCd,swaps:s.systems.stats.swaps,hits:s.systems.stats.swapHits,e:i.enemies.map(e=>[e.hp,e.state,e.x])});emit(incoming+'-'+label,g.capture('final'));};
  at(3);g.cheat('warp','reward');at(4);tap('KeyE');tap('KeyE');at(50);
  if(incoming==='ox')tap('KeyR');
  at(380);g.cheat('spawn','needle_neck',1,341,288);at(390);mark('before');
  key('KeyR',true);
  for(let t=391;t<=450;t++){
    if(t===qAt)key('KeyQ',true);
    g.step(1);
    if(t===391)key('KeyR',false);
    if(t===qAt)key('KeyQ',false);
    const i=g.info(),c=i.shell.play.combat;
    rows.push({tick:t,atk:c.atk,hp:i.enemies[0].hp,active:c.systems.body.maskActive,skills:c.systems.stats.skills});
    const labels={394:'early',399:'contact',415:'resolve',425:'idle'};
    if(labels[t])mark(labels[t]);
  }
  return rows;
}
