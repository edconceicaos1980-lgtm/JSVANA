import {
  AudioContext,
  BiquadFilterNode,
  GainNode
} from 'standardized-audio-context';
import { BehaviorSubject } from 'rxjs';

import { Active } from '@audio/interfaces/active.interface';
import { clamp } from '@audio/utils';
import { Effect, EffectInfo } from './effect';

export interface MesaEQSettings extends Active {
  bands: number[];
  input: number;
  output: number;
}

export interface MesaEQInfo extends EffectInfo {
  params: MesaEQSettings;
}

/** Five-band graphic EQ: 80, 240, 750, 2200 and 6600 Hz. */
export class MesaGraphicEQ extends Effect<MesaEQSettings> {
  static readonly FREQUENCIES = [80, 240, 750, 2200, 6600];
  private readonly inputStage: GainNode<AudioContext>;
  private readonly outputStage: GainNode<AudioContext>;
  private readonly filters: BiquadFilterNode<AudioContext>[];
  private bandsSub$ = new BehaviorSubject<number[]>([0, 0, 0, 0, 0]);
  private inputSub$ = new BehaviorSubject<number>(1);
  private outputSub$ = new BehaviorSubject<number>(1);

  readonly bands$ = this.bandsSub$.asObservable();
  readonly input$ = this.inputSub$.asObservable();
  readonly output$ = this.outputSub$.asObservable();

  get bandValues(): number[] {
    return this.bandsSub$.value;
  }

  get inputValue(): number {
    return this.inputSub$.value;
  }

  get outputValue(): number {
    return this.outputSub$.value;
  }

  constructor(context: AudioContext, id: string, settings?: Partial<MesaEQSettings>) {
    super(context, id);
    this.inputStage = new GainNode(context, { gain: 1 });
    this.filters = MesaGraphicEQ.FREQUENCIES.map(
      frequency =>
        new BiquadFilterNode(context, {
          type: 'peaking',
          frequency,
          Q: 1,
          gain: 0
        })
    );
    this.outputStage = new GainNode(context, { gain: 1 });
    this.processor = [this.inputStage, ...this.filters, this.outputStage];
    this.connectNodes(this.processor);

    const initial = {
      bands: [0, 0, 0, 0, 0],
      input: 1,
      output: 1,
      active: false,
      ...settings
    };
    initial.bands.forEach((value, index) => this.setBand(index, value));
    this.input = initial.input;
    this.output = initial.output;
    this.active = initial.active;
  }

  setBand(index: number, value: number): void {
    if (index < 0 || index >= this.filters.length) return;
    const next = clamp(-12, 12, value);
    const values = [...this.bandsSub$.value];
    values[index] = next;
    this.bandsSub$.next(values);
    this.filters[index].gain.setTargetAtTime(next, this.currentTime, 0.01);
  }

  set input(value: number) {
    const next = clamp(0, 2, value);
    this.inputSub$.next(next);
    this.inputStage.gain.setTargetAtTime(next, this.currentTime, 0.01);
  }

  set output(value: number) {
    const next = clamp(0, 2, value);
    this.outputSub$.next(next);
    this.outputStage.gain.setTargetAtTime(next, this.currentTime, 0.01);
  }

  takeSnapshot(): MesaEQInfo {
    const snapshot = super.takeSnapshot() as MesaEQInfo;
    snapshot.params = {
      active: this.bandsSub$.value !== null && this.activeState,
      bands: [...this.bandsSub$.value],
      input: this.inputSub$.value,
      output: this.outputSub$.value
    };
    return snapshot;
  }

  private get activeState(): boolean {
    return this.isActive;
  }

  private get isActive(): boolean {
    return this.activeSubValue;
  }

  private get activeSubValue(): boolean {
    // Effect exposes active$ as an observable; its snapshot already stores this value.
    return (this as any).activeSub$.value;
  }

  dispose(): void {
    super.dispose();
    this.bandsSub$.complete();
    this.inputSub$.complete();
    this.outputSub$.complete();
  }
}
