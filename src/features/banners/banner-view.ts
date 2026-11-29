import type { BannerSettings } from '../../settings/settings';

export const BANNER_CLASS = 'interface-toolkit-banner';

/** The banner element of one Markdown view. */
export class BannerView {
	readonly el: HTMLElement;
	private readonly img: HTMLImageElement;
	private src = '';

	constructor() {
		this.el = createDiv({ cls: BANNER_CLASS, attr: { 'aria-hidden': 'true' } });
		this.img = this.el.createEl('img', { attr: { alt: '', draggable: 'false' } });
		// A file that exists but cannot be decoded hides the banner instead
		// of showing a broken-image frame. The listener goes with the element.
		this.img.addEventListener('error', () => this.el.addClass('is-broken'));
		this.img.addEventListener('load', () => this.el.removeClass('is-broken'));
	}

	/** Shows `src` with the current presentation settings. */
	update(src: string, settings: BannerSettings): void {
		if (src !== this.src) {
			this.src = src;
			this.el.removeClass('is-broken');
			this.img.src = src;
		}
		this.el.toggleClass('is-faded', settings.fade);
		this.el.setCssProps({
			'--interface-toolkit-banner-height': `${settings.height}px`,
			'--interface-toolkit-banner-position': `${settings.position}%`,
		});
	}

	/** Places the banner immediately before `anchor`, moving it if needed. */
	placeBefore(anchor: HTMLElement): void {
		if (this.el.nextElementSibling !== anchor) anchor.before(this.el);
	}

	remove(): void {
		this.el.remove();
	}
}
