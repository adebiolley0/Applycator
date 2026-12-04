import { Capacitor, registerPlugin } from '@capacitor/core';

/** The app's own form browser (android/…/FormFillerPlugin.java, ios/App/App/FormFillerPlugin.swift). */
export interface FormFillerPlugin {
  /** Opens the form, runs the script on each page, and resolves when the person closes it. */
  open(options: { url: string; script: string; title?: string; doneLabel?: string }): Promise<{ closed: boolean }>;
}

export const FormFiller = registerPlugin<FormFillerPlugin>('FormFiller');

/** Only the phone apps can fill in another site's form; a browser forbids it. */
export const canFillForms = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('FormFiller');
