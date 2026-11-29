import type { App } from 'obsidian';
import type { InterfaceToolkitSettings } from './settings/settings';

/** What a feature module may use from the plugin. Settings are read live. */
export interface ToolkitHost {
	readonly app: App;
	readonly settings: InterfaceToolkitSettings;
	saveSettings(): Promise<void>;
}
