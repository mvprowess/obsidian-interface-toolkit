import { Platform } from 'obsidian';
import type { BannerSettings } from '../../settings/settings';

export const BANNER_CLASS = 'interface-toolkit-banner';

/**
 * The banner element of one Markdown view.
 *
 * The element sits directly before the inline title. Its horizontal extent is
 * measured rather than left to the theme, because themes lay out the note
 * column differently (some limit each element to the readable line width,
 * others only the text): the banner takes the inline title's left edge and
 * width, which every theme places in the text column, or - at full width -
 * the scroll pane's left edge and inner width, flush with the top on
 * desktop. A ResizeObserver on the pane and the title re-measures when
 * either changes size; it observes only this view and is disconnected with
 * the banner.
 */
export class BannerView {
	readonly el: HTMLElement;
	private readonly img: HTMLImageElement;
	private src = '';
	private fullWidth = false;
	private anchor: HTMLElement | null = null;
	private pane: HTMLElement | null = null;
	private observer: ResizeObserver | null = null;

	constructor() {
		this.el = createDiv({ cls: BANNER_CLASS, attr: { 'aria-hidden': 'true' } });
		this.img = this.el.createEl('img', { attr: { alt: '', draggable: 'false' } });
		// A file that exists but cannot be decoded hides the banner instead
		// of showing a broken-image frame. The listeners go with the element.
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
		this.fullWidth = settings.fullWidth;
		this.el.toggleClass('is-faded', settings.fade);
		this.el.toggleClass('is-full-width', settings.fullWidth);
		this.el.setCssProps({
			'--interface-toolkit-banner-height': `${settings.height}px`,
			'--interface-toolkit-banner-position': `${settings.position}%`,
		});
	}

	/**
	 * Places the banner immediately before `anchor` (the inline title) inside
	 * the scroll `pane`, then measures its extent.
	 */
	place(anchor: HTMLElement, pane: HTMLElement): void {
		if (this.el.nextElementSibling !== anchor) anchor.before(this.el);
		if (anchor !== this.anchor || pane !== this.pane) {
			this.anchor = anchor;
			this.pane = pane;
			this.observer?.disconnect();
			this.observer = new ResizeObserver(() => this.layout());
			this.observer.observe(pane);
			this.observer.observe(anchor);
		}
		this.layout();
	}

	/** Aligns the banner with the text column, or with the pane at full width. */
	private layout(): void {
		const { el, anchor, pane } = this;
		const parent = el.parentElement;
		if (anchor === null || pane === null || parent === null) return;

		const parentRect = parent.getBoundingClientRect();
		const parentStyle = getComputedStyle(parent);
		// Where the banner's left edge sits with no horizontal margin.
		const naturalLeft = parentRect.left + parent.clientLeft + parseFloat(parentStyle.paddingLeft);
		const paneRect = pane.getBoundingClientRect();

		let left: number;
		let width: number;
		if (this.fullWidth) {
			left = paneRect.left + pane.clientLeft;
			// clientWidth excludes the scrollbar, so nothing overflows sideways.
			width = pane.clientWidth;
		} else {
			const title = anchor.getBoundingClientRect();
			// A hidden inline title has no box; keep the theme's layout then.
			if (title.width === 0) {
				this.clearLayout();
				return;
			}
			left = title.left;
			width = title.width;
		}

		let top = 0;
		// On phones the pane's top padding keeps clear of the floating header.
		if (this.fullWidth && !Platform.isPhone) {
			const currentTop = el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).marginTop || '0');
			top = currentTop - paneRect.top - pane.clientTop + pane.scrollTop;
		}

		el.addClass('is-measured');
		el.setCssProps({
			'--interface-toolkit-banner-width': `${width}px`,
			'--interface-toolkit-banner-offset-x': `${left - naturalLeft}px`,
			'--interface-toolkit-banner-offset-y': `${-top}px`,
		});
	}

	/** Falls back to the theme's layout of the column. */
	private clearLayout(): void {
		this.el.removeClass('is-measured');
	}

	remove(): void {
		this.observer?.disconnect();
		this.observer = null;
		this.anchor = null;
		this.pane = null;
		this.el.remove();
	}
}
