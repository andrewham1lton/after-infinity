// The site uses the game's grid and brush only. No saved state, store or in-game telemetry.
const canvas=document.querySelector("#ink"), g=canvas.getContext("2d");
const hint=document.querySelector("#hint"), reset=document.querySelector("#again");
const message=document.querySelector("#message"), title=document.querySelector("#question");
const initialTitle=title.textContent, initialMessage=message.textContent;
const date=new Date(), daily=canvas.dataset.board==="daily";
const i=daily ? 3+Math.floor(date.getTime()/86400000)%7 : Number(canvas.dataset.board);
const board=()=>B[i], unit=72, left=unit*.65, boardY=unit*.65;
const pt=k=>[k%100,Math.floor(k/100)];
const xy=([x,y])=>[left+(x-.5)*unit,boardY+(y-.5)*unit];
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
canvas.width=Math.ceil(unit*(board().w+1.3));
canvas.height=Math.ceil(unit*(board().h+1.3));
if(daily)document.querySelector("#day").textContent=date.toISOString().slice(0,10)+" UTC · "+board().name;
let pieces,quiz,flash,show,press,inspecting=false,flight,frame,errors;
const free=d=>!Model.check(pieces,d,board()).hit;
const controls=document.querySelector("#choices");
function draw(time){
  g.clearRect(0,0,canvas.width,canvas.height);
  for(const d of pieces)dragon(d,time);
  if(flight){
    const f=clamp((time-flight.start)/540);
    if(f<1){
      dragon(flight.d,time,f*f*(curve(flight.d).n+board().h+board().w));
      frame=requestAnimationFrame(draw);
    }else flight=null;
  }
  if(show){
    const {dx,dy}=curve(show),a=xy(pt(show.p[0]));
    const end=xy(pt(Model.check(pieces,show,board()).cell??show.p[0]));
    if(free(show)){
      end[0]-=dx*canvas.width;
      end[1]-=dy*canvas.height;
    }
    g.save();g.strokeStyle="#ab321e";g.lineWidth=4;g.setLineDash([9,12]);
    g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(...end);g.stroke();g.restore();
    g.strokeStyle="#ab321e";g.lineWidth=3;g.beginPath();g.arc(...a,.56*unit,0,Math.PI*2);g.stroke();
  }
}
function render(){
  cancelAnimationFrame(frame);
  draw(performance.now());
  hint.disabled=!pieces.length;
  for(const el of controls.children)el.disabled=!pieces.some(d=>d.id===Number(el.value));
}
function choose(d){
  if(!pieces.includes(d))return;
  show=null; flash=null;
  if(quiz){
    show=d;
    if(free(d))message.textContent="That one can fly out. Find a head facing another dragon.";
    else {
      quiz=false;
      title.textContent="Now free all four";
      message.textContent="You found it! Free the dragon facing right to open the path.";
    }
  }else{
    const move=Model.play(pieces,d.id,i);
    if(move.blocked){
      errors++;
      show=d;
      message.textContent="Another dragon blocks this path. Move it first.";
    }else{
      pieces=move.state;
      flight=reduced.matches?null:{d,start:performance.now()};
      const n=pieces.length;
      message.textContent=n ? n+(n===1?" dragon left.":" dragons left.") :
        errors?"Board clear. Every dragon is free.":"Perfect! Every dragon had a clear path.";
      if(!n)title.textContent="All clear";
    }
  }
  render();
}
function restart(){
  pieces=Model.start(i);errors=0;quiz=i<0;flight=show=flash=null;
  title.textContent=initialTitle;message.textContent=initialMessage;
  controls.replaceChildren();
  for(const d of pieces){
    const b=document.createElement("button"),[x,y]=pt(d.p[0]);
    const direction=({"1":"right","-1":"left","100":"down","-100":"up"})[d.p[0]-d.p[1]];
    b.value=d.id;b.textContent="Row "+y+", column "+x+", facing "+direction;
    b.onclick=()=>choose(d);b.onfocus=()=>{show=d;render()};
    controls.append(b);
  }
  render();
}
canvas.addEventListener("click",e=>{
  const r=canvas.getBoundingClientRect();
  const x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
  let hit,distance=unit*(i<0?.88:.65);
  for(const d of pieces)for(const p of curve(d).hits){
    const [a,b]=xy(p),v=Math.hypot(a-x,b-y);
    if(v<distance){hit=d;distance=v}
  }
  if(hit)choose(hit);
});
reset.onclick=restart;
hint.onclick=()=>{
  if(!quiz)errors++;
  show=pieces.find(d=>quiz?!free(d):free(d));
  message.textContent=quiz?"Trace the path from the lowest dragon’s nose.":"Tap the circled head to let it fly.";
  render();
};
restart();

document.querySelector("#share").onclick=async()=>{
  const url=document.querySelector('link[rel="canonical"]').href;
  try {
    if(navigator.share)await navigator.share({title:document.title,text:initialTitle,url});
    else {
      await navigator.clipboard.writeText(url);
      message.textContent="Challenge link copied.";
    }
  }catch(error){
    if(error.name!=="AbortError")window.prompt("Copy the challenge link",url);
  }
};
