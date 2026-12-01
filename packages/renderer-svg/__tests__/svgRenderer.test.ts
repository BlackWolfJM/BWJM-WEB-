import { beforeAll, describe, expect, it } from 'vitest';
import { SVGRenderer } from '../src/index.js';

interface MockElement {
  tagName: string;
  attributes: Record<string, string>;
  children: MockElement[];
  lastChild: MockElement | null;
  textContent: string;
  appendChild(child: MockElement): MockElement;
  removeChild(child: MockElement): MockElement;
  setAttribute(name: string, value: string): void;
}

function createMockElement(tag: string): MockElement {
  return {
    tagName: tag,
    attributes: {},
    children: [],
    lastChild: null,
    textContent: '',
    appendChild(child) {
      this.children.push(child);
      this.lastChild = child;
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter((candidate) => candidate !== child);
      this.lastChild = this.children.length > 0 ? this.children[this.children.length - 1] : null;
      return child;
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  };
}

function allDescendants(element: MockElement): MockElement[] {
  return element.children.flatMap((child) => [child, ...allDescendants(child)]);
}

beforeAll(() => {
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElementNS: (_namespace: string, tag: string) => createMockElement(tag),
    },
  });
});

const range = {
  start: { line: 1, column: 1, offset: 0 },
  end: { line: 4, column: 4, offset: 40 },
};

describe('SVGRenderer', () => {
  it('renders shaded calculus regions with guide slices instead of a placeholder', () => {
    const container = createMockElement('div');
    const renderer = new SVGRenderer(container as unknown as HTMLElement, 720, 390);
    renderer.render({
      id: 'area-dx', range, type: 'calculusviz', mode: 'area-dx', domain: [0, 2],
      f: '2*x', g: 'x^2',
      value: 4/3, valueLabel: 'Área', unit: 'u²',
      polygons: [{ points: [[0,0],[1,2],[2,0],[0,0]], fill: '#a5b4fc' }],
      curves: [{ points: [[0,0],[1,2],[2,0]], color: '#2563eb' }],
      guides: [{ a: [1,0], b: [1,2] }],
    } as never);
    const tags = allDescendants(renderer.getElement() as unknown as MockElement).map(el => el.tagName);
    expect(tags).toContain('polygon');
    expect(tags).toContain('polyline');
    expect(tags).not.toContain('Unsupported node type');
  });

  it('renders the vectors calculated by core instead of placeholder arrows', () => {
    const container = createMockElement('div');
    const renderer = new SVGRenderer(container as unknown as HTMLElement, 300, 200);

    renderer.render({
      id: 'field-1',
      range,
      type: 'vectorfield2d',
      field: ['-y', 'x'],
      xDomain: [-1, 1],
      yDomain: [-1, 1],
      density: 2,
      vectors: [{ position: [0, 0], vector: [1, 0] }],
    } as never);

    const lines = allDescendants(renderer.getElement() as unknown as MockElement)
      .filter((element) => element.tagName === 'line');
    expect(lines).toHaveLength(1);
  });

  it('keeps ticks legible after redrawing in a narrow panel', () => {
    const container = createMockElement('div');
    const renderer = new SVGRenderer(container as unknown as HTMLElement, 720, 360);
    const plot = {
      id: 'narrow-plot', range, type: 'plot2d', equation: 'x-1', domain: [0, 2],
      points: [[0, -1], [1, 0], [2, 1]], grid: false,
    } as const;
    renderer.resize(220, 240);
    renderer.render(plot as never);

    const svg = renderer.getElement() as unknown as MockElement;
    const nodes = allDescendants(svg);
    const xAxis = nodes.find(element =>
      element.tagName === 'line' && element.attributes.y1 === element.attributes.y2 &&
      element.attributes.x1 !== element.attributes.x2,
    )!;
    const xLabels = nodes.filter(element =>
      element.tagName === 'text' && Number(element.attributes.y) === Number(xAxis.attributes.y1) - 10,
    );
    expect(svg.attributes.viewBox).toBe('0 0 220 240');
    expect(xLabels).toHaveLength(3);
    expect(xLabels.map(label => label.attributes['text-anchor'])).toEqual(['start', 'middle', 'end']);
  });

  it('renders contour line segments from sampled surface data', () => {
    const container = createMockElement('div');
    const renderer = new SVGRenderer(container as unknown as HTMLElement, 300, 200);

    renderer.render({
      id: 'contour-1',
      range,
      type: 'contour',
      function: 'x+y',
      xDomain: [-1, 1],
      yDomain: [-1, 1],
      levels: [0],
      surface: {
        x: [[-1, 1], [-1, 1]],
        y: [[-1, -1], [1, 1]],
        z: [[-2, 0], [0, 2]],
      },
    } as never);

    const lines = allDescendants(renderer.getElement() as unknown as MockElement)
      .filter((element) => element.tagName === 'line');
    expect(lines.length).toBeGreaterThan(0);
  });

  it('applies custom plot2d stroke color without CSS override and toggles visible grid lines', () => {
    const container = createMockElement('div');
    const renderer = new SVGRenderer(container as unknown as HTMLElement, 720, 360);
    renderer.render({
      id: 'custom-plot',
      range,
      type: 'plot2d',
      equation: 'sin(x)',
      xDomain: [-5, 5],
      points: [[-5, 0], [0, 1], [5, 0]],
      color: '#e11d48',
      grid: true,
    } as never);

    const svg = renderer.getElement() as unknown as MockElement;
    const nodes = allDescendants(svg);
    const styleNode = nodes.find((el) => el.tagName === 'style')!;
    expect(styleNode.textContent).not.toMatch(/\.plot-line\s*\{[^}]*stroke:/);

    const plotPath = nodes.find((el) => el.tagName === 'path' && el.attributes.class === 'plot-line')!;
    expect(plotPath.attributes.stroke).toBe('#e11d48');

    const gridLines = nodes.filter((el) => el.tagName === 'line' && el.attributes.class === 'grid');
    expect(gridLines.length).toBe(22);
    expect(gridLines[0].attributes.stroke).toBe('#cbd5e1');
  });
});
