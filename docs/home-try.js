(()=>{
const table=document.getElementById("grid");
const {modes,buildTable,populateRandomNumbers}=NumberBoard(table);
const msg=document.querySelector('.status'),win=document.querySelector('.result'),counter=document.querySelector('#count'),question=document.querySelector('.question h2');
let target,total,found;
function play(){
 found=0;
 buildTable(modes.simple);
 for(let tries=0;tries<100;tries++){
  populateRandomNumbers(modes.simple);
  const digits=[...table.querySelectorAll('td')].map(cell=>cell.textContent).filter(Boolean);
  target=digits.includes('5')?'5':digits[0];
  total=digits.filter(n=>n===target).length;
  if(target==='5'&&total===3)break;
 }
 question.textContent=total===3?'Can you find all three '+target+'s?':'Can you find '+(total===1?'the '+target:'all '+total+' '+target+'s')+'?';
 msg.textContent='Tap '+(total===1?'the':'each')+' '+target+' to play.';
 counter.textContent='0 of '+total+' found';table.inert=false;win.hidden=true;
}
table.addEventListener('click',e=>{
 const cell=e.target.closest('td');
 if(!cell||cell.matches('[aria-selected=true]')||found===total)return;
 if(cell.textContent!==target){msg.textContent='Look for a '+target+'. Try again!';return}
 cell.setAttribute('aria-selected','true');
 found++;
 counter.textContent=found+' of '+total+' found';
 msg.textContent=found===total?'Great work!':(total-found===1?'One more to find!':'Great start!');
 if(found===total)setTimeout(()=>{
 table.inert=true;win.hidden=false;
 win.querySelector('strong').textContent=total===1?'You found the '+target+'!':'You found all '+(total===3?'three':total)+' '+target+'s!';
 win.querySelector('a').focus({preventScroll:true})
 },550)
});
win.querySelector('button').onclick=()=>{play();table.rows[0].cells[0].focus({preventScroll:true})};
play();
})();
(()=>{
const portrait=matchMedia('(max-width:620px) and (orientation:portrait)'), landscape=matchMedia('(orientation:landscape) and (max-height:550px)');
const el=s=>document.querySelector(s), start=el('#start-playing'), details=el('.details'), free=document.createElement('div');
free.className='free';free.textContent='Free to play • No sign-up needed';
function layout(){
 if(portrait.matches){el('.quest').after(start);el('.program-main').append(free)}
 else{el('.hero-copy').append(start);el('.question').append(free)}
 if(portrait.matches||landscape.matches)el('#games').after(details);
 else el('.hero').append(details);
}
portrait.addEventListener('change',layout);landscape.addEventListener('change',layout);layout()
})();
