// On the day 2 query, run await returnJourney(). The in-memory setup lowers HP to 1.
// Movement to the actual enemy, dialogue acknowledgments, walk to the gate and the
// next fight all use the default keys. emit(label, PNG data URL) can archive shots.
async function returnJourney(emit=()=>{}) {
  const g=window.__game, checkpoints=[], keys=[];
  const key=(code,down)=>{keys.push([g.info().tick,code,down]);window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));};
  const tap=code=>{key(code,true);g.step(1);key(code,false);g.step(1);};
  const mark=label=>{const i=g.info(),p=i.shell.play;checkpoints.push({label,tick:i.tick,scene:i.scene,room:i.room,x:i.player?.x,state:i.player?.state,death:i.shell.death,dialogue:p?.dialogue,save:i.shell.save,zone:p?.zone,enemies:i.enemies?.map(e=>[e.type,e.hp])});emit(label,g.capture('final'));};
  const until=async(fn,n=2000)=>{for(let j=0;j<n;j++){const i=g.info();if(fn(i))return;g.step(1);if(i.shell.transition)await new Promise(r=>setTimeout(r,0));}throw Error('timeout '+JSON.stringify(checkpoints.map(c=>c.label))+' '+JSON.stringify({tick:g.info().tick,scene:g.info().scene,x:g.info().player?.x,zone:g.info().shell.play?.zone,dialogue:g.info().shell.play?.dialogue,transition:g.info().shell.transition}));};
  g.cheat('hp',1); key('ArrowRight',true); await until(i=>i.player.x>=437); key('ArrowRight',false);
  await until(i=>i.shell.play?.dead);mark('lethal');
  await until(i=>i.scene==='death'&&i.shell.death?.phase==='lights'&&i.shell.death.t>=70);mark('lights');
  await until(i=>i.scene==='hub'&&!i.shell.transition);mark('bo');
  for(let j=0;j<6&&g.info().shell.play?.dialogue;j++){tap('KeyE');if(j===0)mark('line');}
  key('ArrowRight',true);const x=g.info().player.x;await until(i=>i.player.x>x);mark('move');
  await until(i=>i.shell.play?.zone==='gate');mark('gate');key('ArrowRight',false);tap('KeyE');
  await until(i=>i.scene==='room'&&!i.shell.transition);mark('room');
  key('ArrowRight',true);await until(i=>i.enemies.some(e=>Math.abs(e.x-i.player.x)<35));key('KeyX',true);
  await until(i=>i.shell.play?.combat?.stats?.hits>0,180);mark('contact');key('KeyX',false);key('ArrowRight',false);
  return {checkpoints,keys};
}
