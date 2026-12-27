const PictureVoice = (() => {
    const lines = {
        "house": "Let’s build a house!",
        "bus": "Let’s build a bus!",
        "circus-train": "Let’s build a circus train!",
        "rocket": "Let’s build a rocket!",
        "sailboat": "Let’s build a sailboat!",
        "snowman": "Let’s build a snowman!",
        "robot": "Let’s build a robot!",
        "butterfly": "Let’s build a butterfly!",
        "fish": "Let’s build a fish!",
        "cat": "Let’s build a cat!",
        "owl": "Let’s build an owl!",
        "tree": "Let’s build a tree!",
        "flower": "Let’s build a flower!",
        "ice-cream": "Let’s build an ice cream!",
        "circus-tent": "Let’s build a circus tent!",
        "circle": "Circle.",
        "triangle": "Triangle.",
        "square": "Square.",
        "rectangle": "Rectangle.",
        "oval": "Oval.",
        "semicircle": "Semicircle.",
        "fit": "Nice fit!",
        "good": "Well done!",
        "turn": "Tap Turn.",
        "spot": "Try another spot.",
        "extra": "Try another shape.",
        "choose": "Choose a shape.",
        "back": "Piece returned.",
        "done": "You did it!",
        "ask-circle": "Tap a circle.",
        "ask-triangle": "Tap a triangle.",
        "ask-square": "Tap a square.",
        "ask-rectangle": "Tap a rectangle.",
        "fact-circle": "Yes! A circle is round. It has no straight sides and no corners.",
        "fact-triangle": "Yes! A triangle has 3 straight sides and 3 corners.",
        "fact-square": "Yes! A square has 4 equal sides and 4 corners.",
        "fact-rectangle": "Yes! A rectangle has 4 straight sides and 4 corners.",
        "outline": "Follow the outline.",
        "hide": "Try without the outline.",
        "help": "Tap a shape, then tap its spot. Or drag it into place.",
        "rotate": "Tap Turn to rotate a piece."
    };

    // Use the device's default voice and the same pacing as Shape Escape.
    let active;
    function stop() {
        if (!active) return;
        active.onend = active.onerror = null;
        active = null;
        window.speechSynthesis.cancel();
    }

    function play(key, done) {
        stop();
        if (document.hidden || !lines[key] || !window.speechSynthesis ||
            typeof window.SpeechSynthesisUtterance !== "function") {
            done?.();
            return;
        }
        const line = new SpeechSynthesisUtterance(lines[key]);
        active = line;
        line.rate = .84;
        line.pitch = 1.08;
        line.onend = line.onerror = () => {
            if (active !== line) return;
            active = null;
            done?.();
        };
        window.speechSynthesis.speak(line);
    }

    window.addEventListener("pagehide", stop);
    return { lines, play, stop };
})();
