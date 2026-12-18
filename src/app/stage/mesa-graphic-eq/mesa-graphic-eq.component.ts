import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostBinding,
  NgModule,
  OnDestroy,
  OnInit,
  Output
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';

import {
  MesaGraphicEQ,
  MesaEQSettings
} from '@audio/effects/mesa-graphic-eq';
import { AudioContextManager } from '@audio/audio-context-manager.service';
import { PedalComponent, PedalDescriptor } from '../pedal.interface';
import { KnobModule } from '../knob/knob.component';
import { LargeSwitchModule } from '../large-switch/large-switch.component';
import { LedModule } from '../led/led.component';
import { StompboxModule } from '../stompbox/stompbox.component';

@Component({
  selector: 'jsr-mesa-graphic-eq',
  templateUrl: './mesa-graphic-eq.component.html',
  styleUrls: ['./mesa-graphic-eq.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MesaGraphicEQComponent
  implements OnInit, OnDestroy, PedalComponent<MesaEQSettings> {
  @HostBinding('class.pedal')
  pedalClassName = true;

  @Output()
  remove = new EventEmitter<void>();

  destroy$ = new Subject<void>();

  effect: MesaGraphicEQ;
  info: PedalDescriptor;

  readonly bands = ['80 Hz', '240 Hz', '750 Hz', '2.2 kHz', '6.6 kHz'];

  params: MesaEQSettings = {
    bands: [0, 0, 0, 0, 0],
    inputLevel: 1,
    outputLevel: 1,
    active: false
  };

  constructor(private manager: AudioContextManager) {}

  ngOnInit(): void {
    this.effect = new MesaGraphicEQ(
      this.manager.context,
      this.info.id,
      this.params
    );
    this.manager.addEffect(this.effect);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.manager.removeEffect(this.effect);
    this.effect.dispose();
  }
}

@NgModule({
  declarations: [MesaGraphicEQComponent],
  bootstrap: [MesaGraphicEQComponent],
  imports: [CommonModule, KnobModule, LargeSwitchModule, LedModule, StompboxModule]
})
export class MesaGraphicEQModule {}
