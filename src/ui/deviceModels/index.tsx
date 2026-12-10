import type { ComponentType } from 'react';
import type { Device, DeviceCategory, DeviceComponent } from '../../acoustics/types';
import {
  CreativePebbleV3,
  DellS2725h,
  EdifierR1280t,
  GenericDeskSpeaker,
  GenericMonitor,
  LogitechZ407,
} from './desk';
import type { ModelProps } from './parts';
import { BoseSoundLinkFlex, GenericPortable, JblCharge6, JblClip5, JblGo4 } from './portable';
import {
  GenericSoundbar,
  InsigniaNsHsb318,
  SonyHtS100f,
  SonyHtS400,
  SonyHtS40r,
  SonyTheaterBar8,
} from './soundbars';

/**
 * Procedural 3D models of the devices. The models use three.js primitives only.
 * No 3D file and no photo of a product is in the repo.
 *
 * One builder for each device in the catalog (`src/data/devices.ts`).
 * A builder gets the size and the role of one component of the device.
 */
export const CATALOG_MODELS: Record<string, ComponentType<ModelProps>> = {
  'jbl-clip-5': JblClip5,
  'jbl-go-4': JblGo4,
  'jbl-charge-6': JblCharge6,
  'bose-soundlink-flex-2': BoseSoundLinkFlex,
  'sony-ht-s100f': SonyHtS100f,
  'sony-ht-s400': SonyHtS400,
  'sony-ht-s40r': SonyHtS40r,
  'sony-bravia-theater-bar-8': SonyTheaterBar8,
  'insignia-ns-hsb318': InsigniaNsHsb318,
  'dell-s2725h': DellS2725h,
  'creative-pebble-v3': CreativePebbleV3,
  'logitech-z407': LogitechZ407,
  'edifier-r1280t': EdifierR1280t,
};

/** The model for a device that is not in the catalog, by category. */
export const FALLBACK_MODELS: Record<DeviceCategory, ComponentType<ModelProps>> = {
  portable: GenericPortable,
  soundbar: GenericSoundbar,
  'pc-speakers': GenericDeskSpeaker,
  monitor: GenericMonitor,
};

/** The model of one component of a device. The front of the model points to +z. */
export function DeviceModel({ device, component }: { device: Device; component: DeviceComponent }) {
  const Model = CATALOG_MODELS[device.id] ?? FALLBACK_MODELS[device.category];
  return <Model size={component.sizeM} role={component.role} />;
}
