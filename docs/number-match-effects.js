const NumberMatchEffects = (() => {
    function showMatchCelebration(root = document.body) {
        root.querySelector(".match-celebration")?.remove();
        const celebration=document.createElement("div");
        celebration.className="match-celebration";
        celebration.setAttribute("aria-hidden","true");
        celebration.textContent="✨ Nice Job! ✨";
        root.appendChild(celebration);
        globalThis.PenguinWin?.celebrate(celebration, true, true);
        window.setTimeout(()=>celebration.remove(),GameRules.getCelebrationTimings().niceJobMs);
    }

    function showBlockConfetti(anchor,color,root = document.body) {
        const bounds=anchor.getBoundingClientRect();
        const originX=bounds.left+bounds.width/2;
        const originY=bounds.top+bounds.height/2;
        for(let index=0;index<28;index++){
            const particle=document.createElement("span");
            const angle=(Math.PI*2*index/28)+(Math.random()*.22-.11);
            const distance=55+Math.random()*85;
            particle.className="block-confetti";
            particle.setAttribute("aria-hidden","true");
            particle.style.setProperty("--origin-x",`${originX}px`);
            particle.style.setProperty("--origin-y",`${originY}px`);
            particle.style.setProperty("--burst-x",`${Math.cos(angle)*distance}px`);
            particle.style.setProperty("--burst-y",`${Math.sin(angle)*distance-24}px`);
            particle.style.setProperty("--confetti-color",GameRules.getBlockConfettiColor(color));
            particle.style.setProperty("--confetti-rotation",`${Math.random()*540-270}deg`);
            root.appendChild(particle);
            window.setTimeout(()=>particle.remove(),1000);
        }
    }

    return { showMatchCelebration, showBlockConfetti };
})();
