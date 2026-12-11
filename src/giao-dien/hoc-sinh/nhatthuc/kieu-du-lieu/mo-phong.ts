/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type EclipseMode = 'solar_eclipse' | 'lunar_eclipse';

export type ViewTab = 'simulation' | 'observer' | 'tilt_3d' | 'misconceptions' | 'quiz';

export type Language = 'vi' | 'en';

export type CameraPreset = 'overview' | 'top' | 'side' | 'earth_focus';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface Scene3DLabels {
  sun: ProjectedLabel;
  earth: ProjectedLabel;
  moon: ProjectedLabel;
  umbra: ProjectedLabel;
  penumbra: ProjectedLabel;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  sgkReference: string;
}

export interface MisconceptionItem {
  id: string;
  myth: string;
  fact: string;
  detail: string;
  recommendation: string;
}
