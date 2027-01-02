const wordLibrary = [
    ["CAT", "the animal", "ACT"], ["DOG", "the pet", "GOD"], ["SUN", "what shines in the sky"],
    ["BUS", "the vehicle", "SUB"], ["HAT", "what you wear on your head"], ["CUP", "what you drink from"],
    ["PEN", "what you write with"], ["PIG", "the farm animal"], ["FOX", "the animal"],
    ["BED", "where you sleep"], ["HEN", "the bird"], ["BAT", "the flying animal", "TAB"],
    ["MAP", "what shows the way"], ["BAG", "what you carry", "GAB"], ["FAN", "what keeps you cool"],
    ["ANT", "the insect", "TAN"], ["POT", "what you cook in", "TOP", "OPT"], ["NET", "what catches fish", "TEN"],
    ["LOG", "the piece of wood"], ["RAT", "the animal", "ART", "TAR"],
    ["FISH", "the animal"], ["KITE", "what flies on a string"], ["FROG", "the jumping animal"],
    ["DUCK", "the bird"], ["LION", "the animal", "LOIN"], ["CAKE", "the birthday treat"],
    ["BOAT", "what floats"], ["STAR", "the shape", "RATS", "ARTS", "TARS"], ["HAND", "what you wave"],
    ["MILK", "the drink"], ["BIRD", "the animal with feathers"], ["DRUM", "the instrument"],
    ["TREE", "what has branches"], ["MOON", "what shines at night"], ["BALL", "what bounces"],
    ["BOOK", "what you read"], ["BELL", "what rings"], ["DOOR", "what you open"],
    ["SOCK", "what you wear on your foot"], ["SHIP", "the big boat", "HIPS"]
].map(([word, clue, ...alternates]) => ({
    word, clue, alternates, audio: word.toLowerCase(), asset: "art/" + word.toLowerCase() + ".webp"
}));

if (typeof module !== "undefined") module.exports = wordLibrary;
