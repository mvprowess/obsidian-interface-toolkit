import { Component, Plugin } from 'obsidian';
import { BannerModule } from './modules/banners/banners';
import { PropertiesFoldModule } from './modules/properties-fold/properties-fold';
import { InterfaceToolkitSettings, normalizeSettings } from './settings/settings';
import { InterfaceToolkitSettingTab } from './settings/tab';
import type { ToolkitHost } from './types';

export default class InterfaceToolkitPlugin extends Plugin implements ToolkitHost {
	settings!: InterfaceToolkitSettings;
	private propertiesFold: PropertiesFoldModule | null = null;
	private banners: BannerModule | null = null;

	async onload(): Promise<void> {
		this.settings = normalizeSettings(await this.loadData());
		this.addSettingTab(new InterfaceToolkitSettingTab(this.app, this));
		this.applyModules();
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	/**
	 * Starts or stops each module to match its setting, and lets running
	 * modules pick up changed options. A module is a child component:
	 * stopping it unloads the component, which removes everything it
	 * registered and runs its own cleanup. Modules are also unloaded with
	 * the plugin.
	 */
	applyModules(): void {
		this.propertiesFold = this.toggle(
			this.propertiesFold,
			this.settings.propertiesFold.enabled,
			() => new PropertiesFoldModule(this),
		);
		this.banners = this.toggle(this.banners, this.settings.banners.enabled, () => new BannerModule(this));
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
