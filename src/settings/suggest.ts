import { AbstractInputSuggest, App, TFile, TFolder } from 'obsidian';
import { IMAGE_EXTENSIONS } from '../features/banners/resolve';

/** Maximum suggestions shown; the list is filtered as the user types. */
const LIMIT = 50;

function matches(path: string, query: string): boolean {
	return path.toLowerCase().includes(query.toLowerCase().trim());
}

/** Suggests vault folders for a text input. The root is offered as "/". */
export class FolderSuggest extends AbstractInputSuggest<string> {
	constructor(
		app: App,
		private readonly input: HTMLInputElement,
		private readonly onChoose: (path: string) => void,
	) {
		super(app, input);
	}

	protected getSuggestions(query: string): string[] {
		return this.app.vault
			.getAllLoadedFiles()
			.filter((file): file is TFolder => file instanceof TFolder)
			.map((folder) => (folder.isRoot() ? '/' : folder.path))
			.filter((path) => matches(path, query))
			.sort((a, b) => a.localeCompare(b))
			.slice(0, LIMIT);
	}

	renderSuggestion(path: string, el: HTMLElement): void {
		el.setText(path);
	}

	selectSuggestion(path: string): void {
		this.input.value = path;
		this.onChoose(path);
		this.close();
	}
}

/** Suggests image files in the vault for a text input. */
export class ImageSuggest extends AbstractInputSuggest<TFile> {
	constructor(
		app: App,
		private readonly input: HTMLInputElement,
		private readonly onChoose: (path: string) => void,
	) {
		super(app, input);
	}

	protected getSuggestions(query: string): TFile[] {
		return this.app.vault
			.getFiles()
			.filter((file) => IMAGE_EXTENSIONS.has(file.extension.toLowerCase()) && matches(file.path, query))
			.sort((a, b) => a.path.localeCompare(b.path))
			.slice(0, LIMIT);
	}

	renderSuggestion(file: TFile, el: HTMLElement): void {
		el.setText(file.path);
	}

	selectSuggestion(file: TFile): void {
		this.input.value = file.path;
		this.onChoose(file.path);
		this.close();
	}
}
