// Junta muestras PCM mono y las envía en bloques de 4096 a la frecuencia pedida.
// Si el AudioContext va más rápido (Firefox usa la del sistema), promedia las muestras de cada paso.
class PcmCollector extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.buf = new Float32Array(4096);
    this.n = 0;
    this.step = Math.max(1, sampleRate / (options?.processorOptions?.rate || sampleRate));
    this.sum = 0;
    this.count = 0;
    this.pos = 0;
  }
  push(x) {
    this.sum += x;
    this.count++;
    this.pos++;
    if (this.pos < this.step) return;
    this.pos -= this.step;
    this.buf[this.n++] = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (this.n === this.buf.length) {
      this.port.postMessage(this.buf);
      this.buf = new Float32Array(4096);
      this.n = 0;
    }
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input.length) {
      const ch0 = input[0];
      const ch1 = input[1];
      for (let i = 0; i < ch0.length; i++) this.push(ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i]);
    }
    return true;
  }
}
registerProcessor('pcm-collector', PcmCollector);
