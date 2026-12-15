import { WebMercatorViewport, type Viewport } from '@deck.gl/core';
import { CompassWidget, FullscreenWidget } from '@deck.gl/widgets';
import { render } from 'preact';

export class ViewFullscreenWidget extends FullscreenWidget {
  private readonly fullscreenListener = () => this.onFullscreenChange();

  onAdd(): void {
    document.addEventListener('fullscreenchange', this.fullscreenListener);
    this.onFullscreenChange();
  }

  onRemove(): void {
    document.removeEventListener('fullscreenchange', this.fullscreenListener);
    if (this.rootElement) {
      render(null, this.rootElement);
    }
  }
}

export class GeoFullscreenWidget extends ViewFullscreenWidget {
  private readonly compass = new CompassWidget();

  onViewportChange(viewport: Viewport): void {
    if (!(viewport instanceof WebMercatorViewport)) {
      return;
    }
    const previous = this.compass.viewports[viewport.id];
    this.compass.onViewportChange(viewport);
    if (
      !(previous instanceof WebMercatorViewport) ||
      previous.bearing !== viewport.bearing ||
      previous.pitch !== viewport.pitch
    ) {
      this.updateHTML();
    }
  }

  onRenderHTML(rootElement: HTMLElement): void {
    const viewport = this.viewId && this.compass.viewports[this.viewId];
    if (viewport instanceof WebMercatorViewport && (viewport.bearing || viewport.pitch)) {
      this.compass.deck = this.deck;
      this.compass.onRenderHTML(rootElement);
    } else {
      super.onRenderHTML(rootElement);
    }
  }

  onRemove(): void {
    super.onRemove();
    this.compass.deck = undefined;
    this.compass.viewports = {};
  }
}
