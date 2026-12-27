import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {it,expect,vi,afterEach} from "vitest";

const source=readFileSync(new URL("../docs/build-an-alphabet/narration.js",import.meta.url),"utf8");
function setup(){
    vi.useFakeTimers();
    const lines=[];
    const local={lang:"en-GB",localService:true};
    const synth={
        paused:true, resume(){this.paused=false;},
        getVoices:()=>[{lang:"de",localService:true},local],
        speak:line=>lines.push(line),cancel:vi.fn()
    };
    class SpeechSynthesisUtterance extends EventTarget {
        constructor(text){super();this.text=text;}
    }
    const context={Date,speechSynthesis:synth,SpeechSynthesisUtterance,setTimeout,clearTimeout,navigator:{language:"en-GB"}};
    context.window=context;
    runInNewContext(source,context);
    return {voice:context.FuNumberNarration,lines,synth,local};
}
afterEach(()=>vi.useRealTimers());
it("resumes paused speech, prefers local English and retries an unavailable voice once",()=>{
    const {voice,lines,synth,local}=setup();
    voice.speak("Let’s build L.");
    expect(synth.paused).toBe(false);
    expect(synth.cancel).not.toHaveBeenCalled();
    expect(lines[0].voice).toBe(local);
    lines[0].dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(200);
    expect(lines[1].text).toBe(lines[0].text);
    expect(lines[1].voice).toBeUndefined();
    lines[1].dispatchEvent(new Event("error"));
    vi.runAllTimers();
    expect(lines).toHaveLength(2);
});
it("recovers from a silent start without replaying an active line",()=>{
    const {voice,lines,synth}=setup();
    voice.speak("Tap a piece.");
    vi.advanceTimersByTime(2000);
    expect(synth.cancel).toHaveBeenCalledOnce();
    lines[1].dispatchEvent(new Event("start"));
    vi.advanceTimersByTime(4000);
    expect(lines).toHaveLength(2);
});
it("drops old retries after a new instruction or leaving the game",()=>{
    const {voice,lines}=setup();
    voice.speak("First");
    lines[0].dispatchEvent(new Event("error"));
    voice.speak("Second");
    lines[0].dispatchEvent(new Event("end"));
    lines[1].dispatchEvent(new Event("error"));
    voice.stop();
    vi.runAllTimers();
    expect(lines.map(l=>l.text)).toEqual(["First","Second"]);
});

it("speaks only the most recent cue during a burst of changes",()=>{
    const {voice,lines,synth}=setup();
    voice.speak("Choose a shape");
    lines[0].dispatchEvent(new Event("start"));
    for(let i=0;i<20;i++)voice.speak("Piece "+i);
    voice.speak("L for Lion!");
    lines[0].dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(150);
    expect(lines.map(l=>l.text)).toEqual(["Choose a shape","L for Lion!"]);
    expect(synth.cancel).toHaveBeenCalledOnce();
});
it("recovers after start without end and ignores late events from the stalled attempt",()=>{
    const {voice,lines}=setup();
    const onFinish=vi.fn();
    voice.speak("Lion",{onFinish});
    lines[0].dispatchEvent(new Event("start"));
    vi.advanceTimersByTime(5300);
    expect(lines).toHaveLength(2);
    lines[0].dispatchEvent(new Event("end"));
    expect(voice.busy).toBe(true);
    lines[1].dispatchEvent(new Event("end"));
    expect(voice.busy).toBe(false);
    expect(onFinish).toHaveBeenCalledOnce();
    expect(onFinish).toHaveBeenCalledWith(true);
});
it("retries an unexpected mid-sentence error but never replays a stopped cue",()=>{
    const {voice,lines}=setup();
    voice.speak("Hat");
    lines[0].dispatchEvent(new Event("start"));
    lines[0].dispatchEvent(new Event("error"));
    vi.advanceTimersByTime(150);
    expect(lines[1].text).toBe("Hat");
    voice.stop();
    lines[1].dispatchEvent(new Event("error"));
    vi.runAllTimers();
    expect(lines).toHaveLength(2);
});

it("waits for a pending Chrome voice before switching to the newest cue",()=>{
    const {voice,lines,synth}=setup();
    voice.speak("First");
    synth.pending=true;
    voice.stop();
    voice.speak("Second");
    voice.speak("Third");
    expect(synth.cancel).not.toHaveBeenCalled();
    lines[0].dispatchEvent(new Event("start"));
    vi.advanceTimersByTime(150);
    expect(synth.cancel).toHaveBeenCalledOnce();
    expect(lines.map(l=>l.text)).toEqual(["First","Third"]);
});
