globalThis.MemoryBoxAnnouncements = (() => {
    const imageNames = {
        "🐶": "dog", "🚀": "rocket", "🎨": "paint palette", "🦋": "butterfly",
        "🍎": "apple", "🐢": "turtle", "⚽": "football", "🐱": "cat", "🌈": "rainbow"
    };

    function speak(message, append = false) {
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") return;
        if (!append) window.speechSynthesis.cancel();
        const line = new SpeechSynthesisUtterance(message);
        line.rate = .9;
        window.speechSynthesis.speak(line);
    }

    return {
        speak,
        stop: () => window.speechSynthesis?.cancel(),
        pair: card => `number ${card.number} and the ${imageNames[card.emoji]}`
    };
})();
