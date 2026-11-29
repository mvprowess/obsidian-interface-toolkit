import { App, PluginSettingTab, Setting } from 'obsidian';
import type InterfaceToolkitPlugin from '../main';
import { displayBannerSettings } from './banner-settings';

export class InterfaceToolkitSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: InterfaceToolkitPlugin,
	) {
		super(app, plugin);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.displayPropertiesFold(containerEl);
		displayBannerSettings(containerEl, {
			app: this.app,
			settings: this.plugin.settings.banners,
			commit: () => this.commit(),
			redisplay: () => this.display(),
		});
	}

	/** Saves the settings and starts, stops or refreshes features to match them. */
	private async commit(): Promise<void> {
		await this.plugin.saveSettings();
		this.plugin.applyFeatures();
	}

	private displayPropertiesFold(containerEl: HTMLElement): void {
		const settings = this.plugin.settings.propertiesFold;
		new Setting(containerEl).setName('Properties').setHeading();

		new Setting(containerEl)
			.setName('Fold properties when a note opens')
			.setDesc(
				'Properties start folded each time a note opens in a tab. Expanding them by hand keeps them open until another note is opened there.',
			)
			.addToggle((toggle) =>
				toggle.setValue(settings.enabled).onChange(async (value) => {
					settings.enabled = value;
					await this.commit();
				}),
			);

		new Setting(containerEl)
			.setName('Keep new notes expanded')
			.setDesc(
				'A note created while Obsidian is running opens with its properties expanded the first time, so they can be filled in.',
			)
			.addToggle((toggle) =>
				toggle.setValue(settings.keepNewNotesExpanded).onChange(async (value) => {
					settings.keepNewNotesExpanded = value;
					await this.commit();
				}),
			);
	}
}
