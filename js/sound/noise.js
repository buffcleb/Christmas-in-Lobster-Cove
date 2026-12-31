// sound/noise.js — endless noise for waves and wind, made where the browser
// makes its sound. (A looped recording of a second would be heard repeating.)
class Noise extends AudioWorkletProcessor {
  process(inputs, outputs) {
    const out = outputs[0][0];
    for (let i = 0; i < out.length; i++) out[i] = Math.random() * 2 - 1;
    return true;
  }
}
registerProcessor('village-noise', Noise);
