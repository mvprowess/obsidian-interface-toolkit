import { Component, Plugin } from 'obsidian';
import { BannerFeature } from './features/banners/banners';
import { PropertiesFoldFeature } from './features/properties-fold/properties-fold';
import { InterfaceToolkitSettings, normalizeSettings } from './settings/settings';
import { InterfaceToolkitSettingTab } from './settings/tab';
import type { ToolkitHost } from './types';

export default class InterfaceToolkitPlugin extends Plugin implements ToolkitHost {
	settings!: InterfaceToolkitSettings;
	private propertiesFold: PropertiesFoldFeature | null = null;
	private banners: BannerFeature | null = null;

	async onload(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.addSettingTab(new InterfaceToolkitSettingTab(this.app, this));
		this.applyFeatures();
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	/**
	 * Starts or stops each feature to match its setting, and lets running
	 * features pick up changed options. A feature is a child component:
	 * stopping it unloads the component, which removes everything it
	 * registered and runs its own cleanup. Features are also unloaded with
	 * the plugin.
	 */
	applyFeatures(): void {
		this.propertiesFold = this.toggle(
			this.propertiesFold,
			this.settings.propertiesFold.enabled,
			() => new PropertiesFoldFeature(this),
		);
		this.banners = this.toggle(this.banners, this.settings.banners.enabled, () => new BannerFeature(this));
		this.banners?.refresh();
	}

	private toggle<T extends Component>(current: T | null, enabled: boolean, create: () => T): T | null {
		if (enabled && current === null) return this.addChild(create());
		if (!enabled && current !== null) {
			this.removeChild(current);
			return null;
		}
		return current;
	}
}
