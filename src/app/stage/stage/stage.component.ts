import {
  Component,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  HostListener,
  OnInit,
  OnDestroy,
  ComponentRef
} from '@angular/core';
import { moveItemInArray } from '@angular/cdk/drag-drop';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { takeUntil } from 'rxjs/operators';
import { NgsgOrderChange } from 'ng-sortgrid';

import { AudioContextManager } from '@audio/audio-context-manager.service';
import {
  PresetManagerService,
  Preset,
  PresetInfo
} from '@audio/preset-manager.service';
import { EffectInfo } from '@audio/effects/effect';
import { PedalComponent, PedalDescriptor } from '../pedal.interface';
import { PresetNameDialogComponent } from '../preset-name-dialog/preset-name-dialog.component';
import { MatLegacySelectChange as MatSelectChange } from '@angular/material/legacy-select';
import { AudioIO } from '@audio/interfaces/audio-io.interface';
import {
  WapData,
  WapUrlDialogComponent
} from '../wap-url-dialog/wap-url-dialog.component';

@Component({
  selector: 'jsr-stage',
  templateUrl: './stage.component.html',
  styleUrls: ['./stage.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StageComponent implements OnInit, OnDestroy {
  /**
   * Whether the audio stream source is currently active.
   */
  isLinePlugged = false;

  /**
   * Current stage amp and pedals configurations.
   */
  config: Preset;

  /**
   * Currently selected preset id, empty for default preset.
   */
  selectedPresetId: string;

  /**
   * Previously saved user presets.
   */
  presets: PresetInfo[] = [];

  activeInputDevice$ = this.manager.input$;
  activeOutputDevice$ = this.manager.output$;

  get inputDevices(): AudioIO[] {
    return this.manager.inputDevices;
  }

  get outputDevices(): AudioIO[] {
    return this.manager.outputDevices;
  }

  /**
   * Effect types used to group pedals.
   */
  readonly effectTypes = [
    'Tuner',
    'Compressor',
    'Overdrive',
    'Distortion',
    'Fuzz',
    'Chorus',
    'Phaser',
    'Tremolo',
    'Delay',
    'Reverb',
    'Equalizer'
  ];

  /**
   * All available pedals meta data.
   */
  readonly availablePedals: PedalDescriptor[] = [
    {
      id: 'jtu-3',
      type: 'Tuner',
      brand: 'JOSS',
      name: 'Tuner',
      model: 'JTU-3'
    },
    {
      id: 'jcp-1',
      type: 'Compressor',
      brand: 'JOSS',
      name: 'Lemon Squeeze',
      model: 'JCP-1'
    },
    {
      id: 'jbd-2',
      type: 'Overdrive',
      brand: 'JOSS',
      name: 'Blues Driver',
      model: 'JBD-2'
    },
    {
      id: 'jod-3',
      type: 'Overdrive',
      brand: 'JOSS',
      name: 'OverDrive',
      model: 'JOD-3'
    },
    {
      id: 'jds-1',
      type: 'Distortion',
      brand: 'JOSS',
      name: 'Classic Distortion',
      model: 'JDS-1'
    },
    {
      id: 'ehx-small-clone',
      type: 'Chorus',
      brand: 'Electro-Harmonix',
      name: 'Small Clone',
      model: 'EHX Small Clone'
    },
    {
      id: 'ehx-poly-chorus',
      type: 'Chorus',
      brand: 'Electro-Harmonix',
      name: 'Poly Chorus / Echo Flanger',
      model: 'EHX Poly Chorus'
    },
    {
      id: 'tech21-sansamp-classic',
      type: 'Overdrive',
      brand: 'Tech 21',
      name: 'SansAmp Classic',
      model: 'SansAmp Classic'
    },
    {
      id: 'digitech-freqout',
      type: 'Phaser',
      brand: 'DigiTech',
      name: 'FreqOut (feedback-style approximation)',
      model: 'FreqOut'
    },
    {
      id: 'mesa-graphic-eq',
      type: 'Equalizer',
      brand: 'Mesa/Boogie',
      name: '5-Band Graphic EQ',
      model: 'EQ'
    },
    {
      id: 'jmt-2',
      type: 'Distortion',
      brand: 'JOSS',
      name: 'Metal Area',
      model: 'JMT-2'
    },
    {
      id: 'js-bmf',
      type: 'Fuzz',
      brand: 'Ernesto-Saxophonist',
      name: 'Massive Muff π'
    },
    {
      id: 'jch-1',
      type: 'Chorus',
      brand: 'JOSS',
      name: 'Cool Chorus',
      model: 'JCH-1'
    },
    {
      id: 'js-phase-pi-by-2',
      type: 'Phaser',
      brand: 'TSX',
      name: 'phase π/2'
    },
    {
      id: 'jtr-2',
      type: 'Tremolo',
      brand: 'JOSS',
      name: 'Tremolo',
      model: 'JTR-2'
    },
    {
      id: 'soft-yellow-tremolo',
      type: 'Tremolo',
      brand: 'Crazy Doctor',
      name: 'Soft Yellow Tremolo'
    },
    {
      id: 'jdm-2',
      type: 'Delay',
      brand: 'JOSS',
      name: 'Delay',
      model: 'JDM-2'
    },
    {
      id: 'jrv-6',
      type: 'Reverb',
      brand: 'JOSS',
      name: 'Reverb',
      model: 'JRV-6'
    }
  ];
  private presetKeyMap: string[] = [''];

  constructor(
    public dialog: MatDialog,
    private cdRef: ChangeDetectorRef,
    private manager: AudioContextManager,
    private presetsManager: PresetManagerService
  ) {
    this.savePreset = this.savePreset.bind(this);
    this.addWapPedal = this.addWapPedal.bind(this);
  }

  ngOnInit(): void {
    this.presets = this.presetsManager.getPresetsInfo();
    this.afterConfigChange();
    this.updatePresetsKeyMap();
  }

  ngOnDestroy(): void {
    this.presetsManager.setCurrentPreset(this.selectedPresetId);
  }

  /**
   * Updates input audio device.
   */
  handleInputDeviceChange(event: MatSelectChange): void {
    this.manager.changeInputDevice(event.value);
  }

  /**
   * Updates output audio device.
   */
  handleOutputDeviceChange(event: MatSelectChange): void {
    this.manager.changeOutputDevice(event.value);
  }

  @HostListener('window:keyup', ['$event'])
  handlePresetShortcut(event: KeyboardEvent): void {
    const id = this.presetKeyMap[event.key];

    if (
      typeof id === 'undefined' ||
      (event.target as HTMLElement).nodeName.toLowerCase() === 'input'
    ) {
      return;
    }

    this.activatePreset(id);
  }

  /**
   * Updates connect button and audio stream states.
   */
  toggleLineConnection(): void {
    this.isLinePlugged = !this.isLinePlugged;

    if (this.isLinePlugged) {
      this.manager.plugLineIn();
    } else {
      this.manager.unplugLineIn();
    }
  }

  /**
   * Reordering pedals on DnD interactions.
   */
  dropPedal(event: NgsgOrderChange<EffectInfo>, pedal: EffectInfo): void {
    const previousIndex = event.previousOrder.indexOf(pedal);
    const currentIndex = event.currentOrder.indexOf(pedal);
    moveItemInArray(this.config.pedals, previousIndex, currentIndex);
    this.manager.moveEffect(previousIndex, currentIndex);
  }

  /**
   * Opens a dialog to define a new preset name.
   */
  openPresetNameDialog(): void {
    const dialogRef = this.dialog.open(PresetNameDialogComponent, {
      width: '320px',
      data: { name: '' }
    });

    dialogRef.afterClosed().subscribe(this.savePreset);
  }

  requestSavePreset(): void {
    if (this.selectedPresetId) {
      this.savePreset();
    } else {
      this.openPresetNameDialog();
    }
  }

  /**
   * Saves preset to the storage.
   */
  savePreset(name?: string): void {
    if (!name && !this.selectedPresetId) {
      return;
    }

    const preset = this.manager.takeSnapshot();

    if (this.selectedPresetId) {
      preset.id = this.selectedPresetId;
      this.presetsManager.updatePreset(preset);
    } else {
      const result = this.presetsManager.addPreset(preset, name);
      this.presets = result.presets;
      this.selectedPresetId = result.id;
      this.presetsManager.setCurrentPreset(result.id);
      this.updatePresetsKeyMap();
    }
  }

  deletePreset(): void {
    this.presets = this.presetsManager.removePreset(this.selectedPresetId);
    this.updatePresetsKeyMap();
    this.afterConfigChange();
  }

  blankPreset(): void {
    this.selectedPresetId = '';
    this.presetsManager.setCurrentPreset('');
    this.afterConfigChange();
  }

  activatePreset(id: string): void {
    this.selectedPresetId = id;
    this.presetsManager.setCurrentPreset(id);
    this.afterConfigChange();
  }

  /** Exports the current amp and pedal chain as a portable JSON file. */
  exportPresetJson(): void {
    const snapshot = this.manager.takeSnapshot();
    if (!snapshot) {
      return;
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'JSVANA-preset.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  /** Imports an amp and pedal chain from a previously exported JSON file. */
  importPresetJson(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result)) as Preset;
        if (!imported || !imported.cabinet || !Array.isArray(imported.pedals)) {
          throw new Error('Invalid JSVANA preset file');
        }
        const presetName = file.name.replace(/\\.json$/i, '') || 'Imported preset';
        const result = this.presetsManager.addPreset(imported, presetName);
        this.presets = result.presets;
        this.selectedPresetId = result.id;
        this.presetsManager.setCurrentPreset(result.id);
        this.updatePresetsKeyMap();
        this.afterConfigChange();
      } catch (error) {
        console.error('Could not import JSVANA preset:', error);
      } finally {
        input.value = '';
      }
    };
    reader.readAsText(file);
  }

  addPedal(id: string): void {
    const pedalInfo: EffectInfo = {
      model: id,
      params: null as null
    };

    this.config.pedals.push(pedalInfo);
  }

  requestWAP(): void {
    const dialogRef = this.dialog.open(WapUrlDialogComponent, {
      width: '320px',
      data: { url: '' }
    });

    dialogRef.afterClosed().subscribe(this.addWapPedal);
  }

  private addWapPedal(data: WapData): void {
    if (!data?.url || !data?.symbol) {
      return;
    }

    const pedalInfo: EffectInfo = {
      model: 'wap',
      params: null as null,
      url: data.url,
      symbol: data.symbol
    };

    this.config.pedals.push(pedalInfo);
    this.cdRef.markForCheck();
  }

  initPedal(
    componentRef: ComponentRef<PedalComponent<unknown>>,
    pedal: EffectInfo
  ): void {
    const component = componentRef.instance;

    component.remove
      .pipe(takeUntil(component.destroy$))
      .subscribe(() => this.removePedal(componentRef, pedal));

    // If pedal with id doesn't exist this means we're adding WAP.
    component.info = this.availablePedals.find(
      descriptor => descriptor.id === pedal.model
    ) ?? {
      // TODO: handle unique id.
      id: pedal.model,
      url: pedal.url,
      symbol: pedal.symbol
    };

    if (pedal.params) {
      component.params = pedal.params;
    }
  }

  private removePedal(
    componentRef: ComponentRef<PedalComponent<unknown>>,
    pedal: EffectInfo
  ): void {
    this.config.pedals = this.config.pedals.filter(config => config !== pedal);
    componentRef.destroy();
  }

  private afterConfigChange(): void {
    this.config = this.presetsManager.getCurrentPreset();
    this.config.cabinet = { ...this.config.cabinet };
    this.selectedPresetId = this.config.id;
  }

  private updatePresetsKeyMap(): void {
    this.presetKeyMap = this.presets.reduce(
      (map, preset) => {
        map.push(preset.id);

        return map;
      },
      ['']
    );
  }
}
