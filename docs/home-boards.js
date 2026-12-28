function miniBoard(title,index,stage){
 const game=['build-a-number','spell-the-number','skipping-frog'][index];
 const panel=document.createElement('section');
 stage.append(panel);panel.className='mini';panel.id='try-'+game;
 const mode = index === 1 ? 'easy' : 'simple';
 const page = location.protocol === 'file:' ? 'index.html' : '';
 panel.innerHTML = `<header><h2>${title}</h2><a href="${game}/${page}?mode=${mode}">Play full game ▶</a></header>
    <div class="scene"></div>
    <footer><span role="status"></span><button type="button">Try another</button></footer>`;
 const scene=panel.querySelector('.scene'),status=panel.querySelector('[role=status]'),again=panel.querySelector('footer button');
 scene.style.backgroundImage='url("'+["build-a-number/build-a-number-background-v6.webp","spell-the-number/spell-easy.webp","skipping-frog/woodland-creek.jpg"][index]+'")';
 let round=0,won=false;
 function report(correct,button,text){
  if(won)return;
  scene.querySelectorAll('.no').forEach(b=>b.classList.remove('no'));
  button.classList.add(correct?'ok':'no');status.textContent=text;won=correct;status.toggleAttribute('data-win',won)
 }
 function build(){
  const n=[5,4,2,7,3][round%5],L=BuildNumberLogic,parts=L.partsFor(n);
  scene.innerHTML='<span class="digit">'+n+'</span><div class="trace"><svg viewBox="0 0 100 100">'+parts.map(p=>'<path class="guide" d="'+p.path+'"/>').join('')+'</svg></div><div class="pieces"></div>';
  const pieces=scene.querySelector('.pieces'),links=[...scene.querySelectorAll('.trace path')];
  const options=parts.concat([L.partsFor(0)[0],L.partsFor(7)[1],L.partsFor(4)[1],L.partsFor(3)[0]].filter(p=>!parts.some(q=>p.kind===q.kind&&p.rotation===q.rotation))).slice(0,5);
  const placed=[];
  status.textContent='Tap the pieces that make '+n+'.';
  options.sort((x,y)=>x.id.localeCompare(y.id)).forEach(piece=>{
   const b=document.createElement('button');b.setAttribute('aria-label',piece.name);
   b.innerHTML='<svg viewBox="0 0 100 100"><path d="'+piece.path+'"/></svg>';pieces.append(b);
   const svg=b.firstChild,box=svg.firstChild.getBBox(),r=Math.max(box.width,box.height,24)*1.45;
   svg.setAttribute('viewBox',[box.x+(box.width-r)/2,box.y+(box.height-r)/2,r,r].join(' '));
   svg.firstChild.style.strokeWidth=r*.115;
   b.onclick=()=>{
    if(won||b.disabled)return;
    const which=parts.findIndex(p=>L.accepts(piece,p));
    if(which<0){report(false,b,'Look at the dotted line. Try again!');return}
    scene.querySelectorAll('.no').forEach(el=>el.classList.remove('no'));
    b.disabled=true;b.style.opacity='.28';links[which].removeAttribute('class');placed.push(parts[which].id);
    if(L.isComplete(parts,placed))report(true,b,'★ You built '+n+'!');
    else status.textContent='Nice! Find the next piece.'
   }
  });
 }
 function spell(){
  const n=[8,3,7,2,5,1,6,9,4,0][round%10];
  scene.innerHTML='<span class="digit">'+n+'</span>';
  const elements={circus:scene},state={mode:'easy'};
  const ONES=["zero","one","two","three","four","five","six","seven","eight","nine"];
    const TEENS=["ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
    const TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
    const BASIC_NUMBERS=Array.from({length:10},(_,index)=>index);
    const ROUND_TENS=[10,20,30,40,50,60,70,80,90,100];
    const MODES = {
        easy:{label:"Simple",options:BASIC_NUMBERS,rounds:3,hearts:3},
        moderate:{label:"Moderate",options:[...BASIC_NUMBERS,...ROUND_TENS],rounds:5,hearts:5},
        difficult:{label:"Difficult",min:10,max:100,rounds:10,hearts:5}
    };
    const WORD_POSITIONS={
        easy:[
            {left:16,top:45,width:15,height:10},{left:33,top:45,width:15,height:10},{left:50,top:45,width:15,height:10},{left:67,top:45,width:15,height:10},{left:84,top:45,width:15,height:10},
            {left:16,top:72,width:15,height:10},{left:33,top:72,width:15,height:10},{left:50,top:72,width:15,height:10},{left:67,top:72,width:15,height:10},{left:84,top:72,width:15,height:10}
        ],
        moderate:[
            {left:16,top:43,width:14,height:7},{left:33,top:43,width:14,height:7},{left:50,top:43,width:14,height:7},{left:67,top:43,width:14,height:7},{left:84,top:43,width:14,height:7},
            {left:16,top:58.5,width:14,height:7},{left:33,top:58.5,width:14,height:7},{left:50,top:58.5,width:14,height:7},{left:67,top:58.5,width:14,height:7},{left:84,top:58.5,width:14,height:7},
            {left:16,top:73,width:14,height:7},{left:33,top:73,width:14,height:7},{left:50,top:73,width:14,height:7},{left:67,top:73,width:14,height:7},{left:84,top:73,width:14,height:7},
            {left:16,top:87,width:14,height:7},{left:33,top:87,width:14,height:7},{left:50,top:87,width:14,height:7},{left:67,top:87,width:14,height:7},{left:84,top:87,width:14,height:7}
        ]
    };
    function numberWord(n){
        if(n<10) return ONES[n];
        if(n<20) return TEENS[n-10];
        if(n===100) return "one hundred";
        const tens=TENS[Math.floor(n/10)],one=n%10;
        return one ? `${tens} ${ONES[one]}` : tens;
    }
    function choiceWord(n){ return n===100 ? "HUNDRED" : numberWord(n).toUpperCase(); }
    function clearWordChoices(){ elements.circus.querySelectorAll(".word-choice").forEach(button=>button.remove()); }
    function renderWordChoices(){
        clearWordChoices();
        if(state.mode==="difficult") return;
        const positions=WORD_POSITIONS[state.mode];
        MODES[state.mode].options.forEach((value,index)=>{
            const position=positions[index],button=document.createElement("button");
            button.type="button"; button.className="word-choice"; button.dataset.value=String(value);
            button.setAttribute("aria-label",`${choiceWord(value)}, held by a circus animal`);
            button.style.left=`${position.left}%`; button.style.top=`${position.top}%`; button.style.width=`${position.width}%`; button.style.height=`${position.height}%`;
            button.addEventListener("click",()=>chooseWord(value,button));
            elements.circus.append(button);
        });
    }
    
  function chooseWord(value,btn){report(value===n,btn,value===n?'★ '+n+' is '+choiceWord(n)+'!':'Try again. Which word means '+n+'?')}
  renderWordChoices(); status.textContent='Tap the word for '+n+'.';
 }
 function frog(){
  const L=SkippingFrogLogic,skip=L.getMode('simple').skips[round%3];
  let now=0,steps=0,busy=false;
  scene.innerHTML='<canvas width="1200" height="675"></canvas><div class="jump">Count by '+skip+'s</div><div class="stones"></div>';
  const canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d'),W=600,fullRiverWidth=600;
  ctx.scale(2,2);
  function drawStone(value, x, y, options = {}) {
      const scale = .9 + Math.max(0, Math.min(1, (y - 350) / 155)) * .18;
      const sink = options.sink || 0;
      ctx.save();
      ctx.globalAlpha = 1 - sink * .82;
      ctx.translate(x, y + sink * 120);
      ctx.scale(scale, scale);

      ctx.fillStyle = "#284f4e80";
      ctx.beginPath();
      ctx.ellipse(0, 9, 35, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#85765d";
      ctx.beginPath();
      ctx.ellipse(0, 3, 32, 21, 0, 0, Math.PI * 2);
      ctx.fill();

      const face = ctx.createLinearGradient(0, -16, 0, 14);
      face.addColorStop(0, options.current ? "#fff9ad" : "#fff4d6");
      face.addColorStop(1, options.current ? "#ffdf62" : "#d8c49d");
      ctx.fillStyle = face;
      ctx.strokeStyle = options.current ? "#ffe85e" : "#81765f";
      ctx.lineWidth = options.current ? 4 : 2;
      if (options.current || options.hover) {
        ctx.shadowColor = options.current ? "#ffe85e" : "#fff8a6";
        ctx.shadowBlur = options.current ? 16 : 12;
      }
      ctx.beginPath();
      ctx.ellipse(0, -2, 30, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#162f3e";
      ctx.font = `1000 ${W < fullRiverWidth ? 34 : 27}px Trebuchet MS`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(value, 0, -2, 56);
      ctx.restore();
    }
    
  const pic=new Image(),stones=scene.querySelector('.stones'),x=i=>53+i*99,y=i=>184+Math.sin(i*1.85)*31;
  function paint(fx=x(0),fy=y(0)){
   ctx.clearRect(0,0,600,338);
   for(let i=0;i<=5;i++)drawStone(i+now,x(i),y(i),{current:i===0});
   if(pic.naturalWidth){ctx.save();ctx.translate(fx,fy);ctx.scale(-1,1);ctx.drawImage(pic,270,70,955,827,-37,-82,74,64);ctx.restore()}
  }
  pic.onload=()=>paint();pic.src="skipping-frog/river-hop-frog.png";
  function refresh(){
   stones.replaceChildren();paint();
   for(let i=1;i<=5;i++){
    const value=now+i;
    const b=document.createElement('button');b.setAttribute('aria-label','Hop to '+value);
    b.style.left=x(i)/6+'%';b.style.top=y(i)/3.375+'%';stones.append(b);
    b.onclick=()=>{
     if(won||busy)return;
     if(!L.isCorrectStone(now,skip,value)){report(false,b,'Count '+skip+' more from '+now+'.');return}
     busy=true;stones.querySelectorAll('.no').forEach(el=>el.classList.remove('no'));
     const start=performance.now(),speed=matchMedia('(prefers-reduced-motion:reduce)').matches?1:510;
     function hop(t){
      const u=Math.min(1,(t-start)/speed);
      paint(x(0)+(x(i)-x(0))*u,y(0)+(y(i)-y(0))*u-55*4*u*(1-u));
      if(u<1){requestAnimationFrame(hop);return}
      busy=false;steps++;
      if(steps===3){report(true,b,'★ '+[skip,skip*2,skip*3].join(', ')+'! Three great hops!');return}
      now=value;refresh();status.textContent='From '+now+', hop '+skip+' more.'
     }requestAnimationFrame(hop)
    }
   }
  }
  refresh();status.textContent='Hop '+skip+' stones at a time. Start at 0.'
 }
 function reset(){won=false;status.removeAttribute('data-win');[build,spell,frog][index]()}
 again.onclick=()=>{round++;reset()};reset();return panel
}
