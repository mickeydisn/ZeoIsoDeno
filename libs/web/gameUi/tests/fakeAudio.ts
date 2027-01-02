/** A fake AudioContext for the tests: it notes which sources start and stop and which nodes are disconnected. */

class Param {
  value = 0;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
}

export class FakeNode {
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  type = "";
  buffer: unknown = null;
  loop = false;
  curve: unknown = null;
  starts = 0;
  stops: number[] = [];
  cut = false;
  onended: (() => void) | null = null;
  constructor(public kind: string) {}
  connect(to: unknown) {
    return to;
  }
  disconnect() {
    this.cut = true;
  }
  start() {
    this.starts++;
  }
  stop(at: number) {
    this.stops.push(at);
  }
}

export function fakeAudio() {
  const nodes: FakeNode[] = [];
  const make = (kind: string) => () => {
    const n = new FakeNode(kind);
    nodes.push(n);
    return n;
  };
  const ctx = {
    currentTime: 0,
    sampleRate: 100,
    destination: new FakeNode("out"),
    createGain: make("gain"),
    createOscillator: make("source"),
    createBufferSource: make("source"),
    createBiquadFilter: make("filter"),
    createDynamicsCompressor: make("comp"),
    createWaveShaper: make("shaper"),
    createConvolver: make("room"),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c: number) => data[c] };
    },
  };
  /** Ends every source that was told to stop, as the browser would. */
  const endAll = () => {
    for (const n of nodes) if (n.kind === "source" && n.stops.length && n.onended) n.onended(), n.onended = null;
  };
  return { ctx: ctx as unknown as BaseAudioContext, nodes, endAll };
}
