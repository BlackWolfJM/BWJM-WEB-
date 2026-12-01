import { MathMDNode } from "@mathmd/ast";

interface SurfaceGrid {
  x: number[][];
  y: number[][];
  z: number[][];
}

interface RenderedVectorField {
  vectors: Array<{ position: [number, number]; vector: [number, number] }>;
}

type RenderedContour = Extract<MathMDNode, { type: "contour" }> & { surface?: SurfaceGrid };
type RenderedVectorFieldNode = Extract<MathMDNode, { type: "vectorfield2d" }> & Partial<RenderedVectorField>;

const CONTOUR_SEGMENTS: Readonly<Record<number, ReadonlyArray<readonly [number, number]>>> = {
  1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]],
  5: [[3, 2], [0, 1]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]],
  9: [[0, 2]], 10: [[0, 3], [1, 2]], 11: [[1, 2]], 12: [[1, 3]],
  13: [[0, 1]], 14: [[3, 0]],
};

/**
 * SVG Renderer for MathMD 2D visualizations
 * Handles plot2d, vector2d, and other 2D elements
 */
export class SVGRenderer {
  private svgElement: SVGSVGElement;
  private width: number;
  private height: number;
  
  constructor(container: HTMLElement, width: number = 800, height: number = 600) {
    this.width = width;
    this.height = height;
    
    // Create SVG element
    this.svgElement = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svgElement.setAttribute("width", width.toString());
    this.svgElement.setAttribute("height", height.toString());
    this.svgElement.setAttribute("viewBox", `0 0 ${width} ${height}`);
    this.svgElement.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    
    // Add default styling (do not hardcode stroke on .plot-line so SVG stroke attribute applies)
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = `
      .axis { stroke: #334155; stroke-width: 1.25; }
      .grid { stroke: #cbd5e1; stroke-width: 1; stroke-dasharray: 3 3; }
      .plot-line { stroke-width: 2.5; fill: none; }
      .vector { stroke-width: 2; }
      .vector-head { }
      .point { fill: #009900; }
      .label { font-family: Arial, sans-serif; font-size: 12px; fill: #334155; }
    `;
    this.svgElement.appendChild(style);
    
    container.appendChild(this.svgElement);
  }
  
  /**
   * Render a MathMD node to SVG
   */
  render(node: MathMDNode): void {
    // Clear previous content (except defs/style)
    while (this.svgElement.children.length > 1) {
      this.svgElement.removeChild(this.svgElement.lastChild!);
    }
    
    switch (node.type) {
      case "calculusviz":
        this.renderCalculusViz(node as any);
        break;

      case "flow2d":
        this.renderFlow2D(node as any);
        break;

      case "parametric2d":
        this.renderParametric2D(node as any);
        break;

      case "polar2d":
        this.renderPolar2D(node as any);
        break;

      case "plot2d":
        this.renderPlot2D(node);
        break;
        
      case "vector2d":
        this.renderVector2D(node);
        break;
        
      case "point2d":
        this.renderPoint2D(node);
        break;
        
      case "contour":
        this.renderContour(node as RenderedContour);
        break;
        
      case "vectorfield2d":
        this.renderVectorField2D(node as RenderedVectorFieldNode);
        break;

      case "conic":
        this.renderConic(node as any);
        break;

      default:
        // For unsupported node types, render placeholder
        this.renderPlaceholder(node);
        break;
    }
  }
  
  /** Scientific 2D domains, guides and boundaries for ten calculus insertion modes. */
  private renderCalculusViz(node: Extract<MathMDNode, { type: "calculusviz" }> & {
    polygons?: Array<{ points: number[][]; fill?: string; role?: string }>;
    curves?: Array<{ points: number[][]; color?: string; label?: string; role?: string }>;
    guides?: Array<{ a: [number, number]; b: [number, number]; label?: string }>;
    markers?: Array<{ point: [number, number]; color?: string; label: string }>;
    error?: string;
  }): void {
    if (node.error) {
      const message = document.createElementNS("http://www.w3.org/2000/svg", "text");
      message.setAttribute("x", "25");
      message.setAttribute("y", "55");
      message.setAttribute("font-size", "14");
      message.setAttribute("fill", "#be123c");
      message.textContent = "No se pudo construir la región: " + node.error.slice(0, 100);
      this.svgElement.appendChild(message);
      return;
    }
    const polygons = node.polygons ?? [];
    const curves = node.curves ?? [];
    const guides = node.guides ?? [];
    const markers = node.markers ?? [];
    const points = [
      ...polygons.flatMap(polygon => polygon.points),
      ...curves.flatMap(curve => curve.points),
      ...guides.flatMap(guide => [guide.a, guide.b]),
      ...markers.map(marker => marker.point),
    ].filter(p => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (points.length === 0) return;
    const xValues = points.map(p => p[0]), yValues = points.map(p => p[1]);
    const minX = Math.min(...xValues), maxX = Math.max(...xValues);
    const minY = Math.min(...yValues), maxY = Math.max(...yValues);
    const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    const ratio = this.width / this.height;
    const spanX = (node.mode === "riemann" ? Math.max(maxX - minX, 0.5)
      : Math.max(maxX - minX, (maxY - minY) * ratio, 0.5)) * 1.2;
    const spanY = node.mode === "riemann" ? Math.max(maxY - minY, 0.5) * 1.2 : spanX / ratio;
    const loX = midX - spanX / 2, hiX = midX + spanX / 2;
    const loY = midY - spanY / 2, hiY = midY + spanY / 2;
    const transform = this.createTransform(loX, hiX, loY, hiY);
    this.renderGrid(transform,loX,hiX,loY,hiY,.35);
    this.renderAxes(transform,loX,hiX,loY,hiY);
    const pointString = (p:number[]) => transform.x(p[0]).toFixed(2) + "," + transform.y(p[1]).toFixed(2);
    for (const polygon of polygons) {
      if (polygon.points.length < 3) continue;
      const item = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      item.setAttribute("points", polygon.points.map(pointString).join(" "));
      if (polygon.role === "riemann-rectangle") {
        item.setAttribute("class", "bwjm-riemann-rectangle");
        item.setAttribute("data-x0", String(polygon.points[0][0]));
        item.setAttribute("data-x1", String(polygon.points[1][0]));
        item.setAttribute("data-y-bottom", String(polygon.points[0][1]));
        item.setAttribute("data-y-top", String(polygon.points[2][1]));
      }
      if (node.mode === "riemann") item.setAttribute("data-riemann-rectangle", "");
      const rectColor = node.color ?? polygon.fill ?? "#93c5fd";
      item.setAttribute("fill", rectColor);
      item.setAttribute("fill-opacity", node.mode === "riemann" ? "0.42" : "0.38");
      item.setAttribute("stroke", node.mode === "riemann" ? rectColor : "#64748b");
      item.setAttribute("stroke-opacity", node.mode === "riemann" ? "0.85" : "0.4");
      item.setAttribute("stroke-width", node.mode === "riemann" ? "1.35" : "1");
      this.svgElement.appendChild(item);
    }
    for (const guide of guides) {
      const item = document.createElementNS("http://www.w3.org/2000/svg", "line");
      item.setAttribute("x1", String(transform.x(guide.a[0])));
      item.setAttribute("y1", String(transform.y(guide.a[1])));
      item.setAttribute("x2", String(transform.x(guide.b[0])));
      item.setAttribute("y2", String(transform.y(guide.b[1])));
      item.setAttribute("stroke", guide.label ? "#d97706" : "#64748b");
      item.setAttribute("stroke-width", guide.label ? "1.8" : "1");
      item.setAttribute("stroke-dasharray", guide.label ? "3 3" : "4 6");
      this.svgElement.appendChild(item);
    }
    for (const curve of curves) {
      const finite = curve.points.filter(p => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (finite.length < 2) continue;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      path.setAttribute("points", finite.map(pointString).join(" "));
      if (curve.role) path.setAttribute("data-curve", curve.role);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", curve.color ?? "#2563eb");
      path.setAttribute("stroke-width", "2.6");
      this.svgElement.appendChild(path);
    }
    // Mark the two mathematical intersections on top of both curves and the
    // translucent rectangles. Generic calculusviz nodes need not provide markers.
    for (const marker of markers) {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("class", "bwjm-riemann-intersection");
      circle.setAttribute("cx", String(transform.x(marker.point[0])));
      circle.setAttribute("cy", String(transform.y(marker.point[1])));
      circle.setAttribute("r", "5");
      circle.setAttribute("fill", marker.color ?? "#0f766e");
      circle.setAttribute("stroke", "white");
      circle.setAttribute("stroke-width", "1.8");
      circle.setAttribute("data-x", String(marker.point[0]));
      circle.setAttribute("data-y", String(marker.point[1]));
      const accessible = document.createElementNS("http://www.w3.org/2000/svg", "title");
      accessible.textContent = "Cruce " + marker.label;
      circle.appendChild(accessible);
      this.svgElement.appendChild(circle);
    }
  }

  /**
   * Streamline geometry computed with RK4 by @mathmd/math.
   */
  private renderFlow2D(node: Extract<MathMDNode, { type: "flow2d" }> & {
    flowlines: number[][][];
    vectors: Array<{ position: [number, number]; vector: [number, number] }>;
    currentT: number;
  }): void {
    const [xMin, xMax] = node.xDomain, [yMin, yMax] = node.yDomain;
    const tx = this.createTransform(xMin, xMax, yMin, yMax);
    this.renderGrid(tx, xMin, xMax, yMin, yMax, 0.3);
    this.renderAxes(tx, xMin, xMax, yMin, yMax);
    if (node.showVectors) {
      for (const item of node.vectors) {
        const [vx, vy] = item.vector;
        const magnitude = Math.hypot(vx, vy);
        if (!Number.isFinite(magnitude) || magnitude < 1e-9) continue;
        const [x, y] = item.position;
        const length = Math.min(14, 5 + 4 * magnitude);
        const x1 = tx.x(x), y1 = tx.y(y);
        const x2 = x1 + vx / magnitude * length, y2 = y1 - vy / magnitude * length;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", String(x1)); line.setAttribute("y1", String(y1));
        line.setAttribute("x2", String(x2)); line.setAttribute("y2", String(y2));
        line.setAttribute("stroke", "#93a4b8"); line.setAttribute("stroke-width", "1.2");
        this.svgElement.appendChild(line);
      }
    }
    for (const line of node.flowlines) {
      const visible = line.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (visible.length < 2) continue;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", visible.map((p, i) => (i === 0 ? "M " : "L ") +
        tx.x(p[0]).toFixed(2) + " " + tx.y(p[1]).toFixed(2)).join(" "));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", node.color ?? "#2563eb");
      path.setAttribute("stroke-width", "2.5");
      this.svgElement.appendChild(path);
      if (node.showParticles) {
        const index = Math.max(0, Math.min(visible.length - 1, Math.floor(node.currentT / (node.stepSize ?? 0.04))));
        const [x, y] = visible[index];
        const particle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        particle.setAttribute("cx", String(tx.x(x)));
        particle.setAttribute("cy", String(tx.y(y)));
        particle.setAttribute("r", "5.5"); particle.setAttribute("fill", "#e11d48");
        particle.setAttribute("stroke", "#fff"); particle.setAttribute("stroke-width", "1.6");
        this.svgElement.appendChild(particle);
      }
    }
  }

  /**
   * Render a moving 2D parametric curve with a particle and Frenet vectors.
   * Measurements and derivatives are computed by @mathmd/math, not the renderer.
   */
  private renderParametric2D(node: Extract<MathMDNode, { type: "parametric2d" }> & {
    points: number[][];
    currentT: number;
    kinematics: { position: { x: number; y: number }; velocity: { x: number; y: number };
      acceleration: { x: number; y: number }; tangent: { x: number; y: number }; normal: { x: number; y: number } };
  }): void {
    const pairs = node.points.filter(p => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (pairs.length < 2) return;
    const xs = pairs.map(p => p[0]), ys = pairs.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const span = Math.max(maxX - minX, maxY - minY, 0.001);
    const pad = span * 0.18;
    const pos = node.kinematics.position;
    const finiteParticle = Number.isFinite(pos.x) && Number.isFinite(pos.y);
    const xLow = node.followParticle && finiteParticle ? pos.x - span * 0.5 - pad : minX - pad;
    const xHigh = node.followParticle && finiteParticle ? pos.x + span * 0.5 + pad : maxX + pad;
    const yLow = node.followParticle && finiteParticle ? pos.y - span * 0.5 - pad : minY - pad;
    const yHigh = node.followParticle && finiteParticle ? pos.y + span * 0.5 + pad : maxY + pad;
    const tx = this.createTransform(xLow, xHigh, yLow, yHigh);
    this.renderGrid(tx, xLow, xHigh, yLow, yHigh, 0.3);
    this.renderAxes(tx, xLow, xHigh, yLow, yHigh);
    const makePath = (points: number[][]): SVGPathElement => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", points.map((p, i) => (i === 0 ? "M " : " L ") +
        tx.x(p[0]).toFixed(2) + " " + tx.y(p[1]).toFixed(2)).join(""));
      path.setAttribute("fill", "none");
      return path;
    };
    const path = makePath(pairs);
    path.setAttribute("stroke", node.color ?? "#2563eb");
    path.setAttribute("stroke-width", "2.5");
    this.svgElement.appendChild(path);
    if (node.animated === false) return; // Static curve only; no moving marker or Frenet vectors.
    const frac = Math.max(0, Math.min(1, (node.currentT - node.tDomain[0]) /
      (node.tDomain[1] - node.tDomain[0])));
    if (node.showTrail) {
      const count = Math.max(1, Math.floor(frac * (pairs.length - 1)));
      const start = Math.max(0, count - (node.trailLength ?? pairs.length));
      const trail = makePath(pairs.slice(start, count + 1));
      trail.setAttribute("stroke", "#e11d48");
      trail.setAttribute("stroke-width", "4");
      trail.setAttribute("stroke-linecap", "round");
      this.svgElement.appendChild(trail);
    }
    if (!finiteParticle) return;
    const px = tx.x(pos.x), py = tx.y(pos.y);
    const drawVector = (vec: { x: number; y: number }, color: string, name: string) => {
      const norm = Math.hypot(vec.x, vec.y);
      if (!Number.isFinite(norm) || norm < 1e-10) return;
      const distance = Math.min(span * 0.3, span * 0.2 * norm);
      const ex = tx.x(pos.x + vec.x / norm * distance);
      const ey = tx.y(pos.y + vec.y / norm * distance);
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", String(px)); line.setAttribute("y1", String(py));
      line.setAttribute("x2", String(ex)); line.setAttribute("y2", String(ey));
      line.setAttribute("stroke", color); line.setAttribute("stroke-width", "2.6");
      this.svgElement.appendChild(line);
      const angle = Math.atan2(ey - py, ex - px);
      const arrow = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      const tip1 = [ex - 10 * Math.cos(angle - 0.48), ey - 10 * Math.sin(angle - 0.48)];
      const tip2 = [ex - 10 * Math.cos(angle + 0.48), ey - 10 * Math.sin(angle + 0.48)];
      arrow.setAttribute("points", `${ex},${ey} ${tip1[0]},${tip1[1]} ${tip2[0]},${tip2[1]}`);
      arrow.setAttribute("fill", color);
      this.svgElement.appendChild(arrow);
      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("x", String(ex + 5)); label.setAttribute("y", String(ey - 5));
      label.setAttribute("font-size", "13"); label.setAttribute("fill", color);
      label.textContent = name;
      this.svgElement.appendChild(label);
    };
    if (node.showVelocity) drawVector(node.kinematics.velocity, "#059669", "v");
    if (node.showAcceleration) drawVector(node.kinematics.acceleration, "#d97706", "a");
    if (node.showTangent) drawVector(node.kinematics.tangent, "#0284c7", "T");
    if (node.showNormal) drawVector(node.kinematics.normal, "#9333ea", "N");
    const particle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    particle.setAttribute("cx", String(px)); particle.setAttribute("cy", String(py));
    particle.setAttribute("r", "7");
    particle.setAttribute("fill", "#e11d48");
    particle.setAttribute("stroke", "#ffffff");
    particle.setAttribute("stroke-width", "2");
    this.svgElement.appendChild(particle);
  }

  /**
   * Render a 2D polar curve r = f(theta) with concentric polar grid rings,
   * angular rays (every 30°), and optional animated radius vector r(theta).
   */
  private renderPolar2D(
    node: Extract<MathMDNode, { type: "polar2d" }> & {
      points?: number[][];
      maxRadius?: number;
      currentTheta?: number;
      kinematics?: {
        theta: number;
        r: number;
        position: { x: number; y: number };
        tangent: { x: number; y: number };
      };
    },
  ): void {
    const pairs = (node.points ?? []).filter(
      (p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]),
    );
    const maxR = Math.max(node.maxRadius ?? 1, 0.25);
    const extent = maxR * 1.22;

    // Maintain 1:1 geometric aspect ratio so polar circles are never stretched into ellipses
    const aspect = this.width / Math.max(this.height, 1);
    const xExtent = aspect >= 1 ? extent * aspect : extent;
    const yExtent = aspect >= 1 ? extent : extent / aspect;
    const tx = this.createTransform(-xExtent, xExtent, -yExtent, yExtent);
    const cx = tx.x(0);
    const cy = tx.y(0);

    if (node.polarGrid !== false) {
      const rings = 4;
      for (let i = 1; i <= rings; i++) {
        const rVal = (maxR * i) / rings;
        const rx = Math.abs(tx.x(rVal) - cx);
        const ry = Math.abs(tx.y(rVal) - cy);
        const circle = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
        circle.setAttribute("cx", cx.toFixed(2));
        circle.setAttribute("cy", cy.toFixed(2));
        circle.setAttribute("rx", rx.toFixed(2));
        circle.setAttribute("ry", ry.toFixed(2));
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", "#cbd5e1");
        circle.setAttribute("stroke-width", i === rings ? "1.2" : "0.9");
        circle.setAttribute("stroke-dasharray", i === rings ? "none" : "3 3");
        circle.setAttribute("class", "polar-grid-ring");
        this.svgElement.appendChild(circle);

        const rLabel = document.createElementNS("http://www.w3.org/2000/svg", "text");
        rLabel.setAttribute("x", (cx + rx + 3).toFixed(2));
        rLabel.setAttribute("y", (cy - 3).toFixed(2));
        rLabel.setAttribute("font-size", "10.5");
        rLabel.setAttribute("fill", "#64748b");
        rLabel.textContent = Number(rVal.toFixed(2)).toString();
        this.svgElement.appendChild(rLabel);
      }

      const angleLabels: ReadonlyArray<readonly [number, string]> = [
        [0, "0"],
        [Math.PI / 6, "π/6"],
        [Math.PI / 3, "π/3"],
        [Math.PI / 2, "π/2"],
        [(2 * Math.PI) / 3, "2π/3"],
        [(5 * Math.PI) / 6, "5π/6"],
        [Math.PI, "π"],
        [(7 * Math.PI) / 6, "7π/6"],
        [(4 * Math.PI) / 3, "4π/3"],
        [(3 * Math.PI) / 2, "3π/2"],
        [(5 * Math.PI) / 3, "5π/3"],
        [(11 * Math.PI) / 6, "11π/6"],
      ];
      const rayRadius = maxR * 1.05;
      const labelRadius = maxR * 1.14;
      for (const [ang, text] of angleLabels) {
        const xEnd = tx.x(rayRadius * Math.cos(ang));
        const yEnd = tx.y(rayRadius * Math.sin(ang));
        const ray = document.createElementNS("http://www.w3.org/2000/svg", "line");
        ray.setAttribute("x1", cx.toFixed(2));
        ray.setAttribute("y1", cy.toFixed(2));
        ray.setAttribute("x2", xEnd.toFixed(2));
        ray.setAttribute("y2", yEnd.toFixed(2));
        ray.setAttribute("stroke", "#cbd5e1");
        ray.setAttribute("stroke-width", "0.9");
        ray.setAttribute("stroke-dasharray", "3 3");
        ray.setAttribute("class", "polar-grid-ray");
        this.svgElement.appendChild(ray);

        const lx = tx.x(labelRadius * Math.cos(ang));
        const ly = tx.y(labelRadius * Math.sin(ang));
        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("x", lx.toFixed(2));
        label.setAttribute("y", (ly + 4).toFixed(2));
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("font-size", "11");
        label.setAttribute("fill", "#475569");
        label.textContent = text;
        this.svgElement.appendChild(label);
      }
    }

    this.renderAxes(tx, -xExtent, xExtent, -yExtent, yExtent);

    if (pairs.length >= 2) {
      const makePath = (pts: number[][]): SVGPathElement => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute(
          "d",
          pts
            .map(
              (pt, idx) =>
                (idx === 0 ? "M " : " L ") +
                tx.x(pt[0]).toFixed(2) +
                " " +
                tx.y(pt[1]).toFixed(2),
            )
            .join(""),
        );
        p.setAttribute("fill", "none");
        return p;
      };

      const curvePath = makePath(pairs);
      curvePath.setAttribute("class", "plot-line");
      curvePath.setAttribute("stroke", node.color ?? "#0284c7");
      curvePath.setAttribute("stroke-width", "2.5");
      this.svgElement.appendChild(curvePath);

      if (node.animated && node.kinematics) {
        const thetaNow = node.currentTheta ?? node.thetaDomain[0];
        const frac = Math.max(
          0,
          Math.min(
            1,
            (thetaNow - node.thetaDomain[0]) /
              Math.max(1e-9, node.thetaDomain[1] - node.thetaDomain[0]),
          ),
        );
        if (node.showTrail !== false) {
          const count = Math.max(1, Math.floor(frac * (pairs.length - 1)));
          const trail = makePath(pairs.slice(0, count + 1));
          trail.setAttribute("stroke", "#e11d48");
          trail.setAttribute("stroke-width", "3.6");
          trail.setAttribute("stroke-linecap", "round");
          this.svgElement.appendChild(trail);
        }

        const pos = node.kinematics.position;
        if (Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
          const px = tx.x(pos.x);
          const py = tx.y(pos.y);

          if (node.showRadiusVector !== false) {
            const radiusLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
            radiusLine.setAttribute("x1", cx.toFixed(2));
            radiusLine.setAttribute("y1", cy.toFixed(2));
            radiusLine.setAttribute("x2", px.toFixed(2));
            radiusLine.setAttribute("y2", py.toFixed(2));
            radiusLine.setAttribute("stroke", "#e11d48");
            radiusLine.setAttribute("stroke-width", "2.2");
            this.svgElement.appendChild(radiusLine);
          }

          if (node.showTangent) {
            const tVec = node.kinematics.tangent;
            const len = maxR * 0.35;
            const ex = tx.x(pos.x + tVec.x * len);
            const ey = tx.y(pos.y + tVec.y * len);
            const tLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
            tLine.setAttribute("x1", px.toFixed(2));
            tLine.setAttribute("y1", py.toFixed(2));
            tLine.setAttribute("x2", ex.toFixed(2));
            tLine.setAttribute("y2", ey.toFixed(2));
            tLine.setAttribute("stroke", "#059669");
            tLine.setAttribute("stroke-width", "2.2");
            this.svgElement.appendChild(tLine);
          }

          const particle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          particle.setAttribute("cx", px.toFixed(2));
          particle.setAttribute("cy", py.toFixed(2));
          particle.setAttribute("r", "6.5");
          particle.setAttribute("fill", "#e11d48");
          particle.setAttribute("stroke", "#ffffff");
          particle.setAttribute("stroke-width", "2");
          this.svgElement.appendChild(particle);
        }
      }
    }
  }

  /**
   * Render a contour node
   */
  private renderContour(node: RenderedContour): void {
    const { color = "#0284c7", surface, grid = true, showLabels = true } = node;
    if (!surface) {
      this.renderPlaceholder(node);
      return;
    }

    const zValues = surface.z.flat().filter(Number.isFinite);
    if (zValues.length === 0) return;
    const minZ = Math.min(...zValues);
    const maxZ = Math.max(...zValues);
    const levelCount = typeof node.levels === "number" ? node.levels : 10;
    const levels = Array.isArray(node.levels)
      ? node.levels
      : Array.from({ length: levelCount }, (_, index) =>
          minZ + ((index + 1) / (levelCount + 1)) * (maxZ - minZ));
    const transform = this.createTransform(
      node.xDomain[0], node.xDomain[1], node.yDomain[0], node.yDomain[1],
    );

    if (grid !== false) {
      this.renderGrid(
        transform,
        node.xDomain[0],
        node.xDomain[1],
        node.yDomain[0],
        node.yDomain[1],
        0.35,
      );
    }
    this.renderAxes(
      transform,
      node.xDomain[0],
      node.xDomain[1],
      node.yDomain[0],
      node.yDomain[1],
    );

    const placedLabels: Array<{ x: number; y: number }> = [];

    for (let levelIdx = 0; levelIdx < levels.length; levelIdx += 1) {
      const level = levels[levelIdx];
      let bestLabelCandidate: { x: number; y: number } | null = null;
      let bestScore = Infinity;
      const targetX = this.width * (0.28 + ((levelIdx * 0.17) % 0.44));
      const targetY = this.height * (0.24 + ((levelIdx * 0.23) % 0.52));

      for (let row = 0; row < surface.z.length - 1; row += 1) {
        for (let column = 0; column < surface.z[row].length - 1; column += 1) {
          const corners = [
            [surface.x[row][column], surface.y[row][column], surface.z[row][column]],
            [surface.x[row][column + 1], surface.y[row][column + 1], surface.z[row][column + 1]],
            [surface.x[row + 1][column + 1], surface.y[row + 1][column + 1], surface.z[row + 1][column + 1]],
            [surface.x[row + 1][column], surface.y[row + 1][column], surface.z[row + 1][column]],
          ] as const;
          const mask = corners.reduce((value, corner, index) =>
            value | (corner[2] >= level ? 1 << index : 0), 0);
          const segments = CONTOUR_SEGMENTS[mask] ?? [];
          const edges = [[0, 1], [1, 2], [2, 3], [3, 0]] as const;

          for (const [firstEdge, secondEdge] of segments) {
            const interpolate = (edgeIndex: number): [number, number] => {
              const [firstIndex, secondIndex] = edges[edgeIndex];
              const first = corners[firstIndex];
              const second = corners[secondIndex];
              const denominator = second[2] - first[2];
              const ratio = denominator === 0 ? 0.5 : (level - first[2]) / denominator;
              return [
                first[0] + ratio * (second[0] - first[0]),
                first[1] + ratio * (second[1] - first[1]),
              ];
            };
            const start = interpolate(firstEdge);
            const end = interpolate(secondEdge);
            const sx = transform.x(start[0]);
            const sy = transform.y(start[1]);
            const ex = transform.x(end[0]);
            const ey = transform.y(end[1]);
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", sx.toString());
            line.setAttribute("y1", sy.toString());
            line.setAttribute("x2", ex.toString());
            line.setAttribute("y2", ey.toString());
            line.setAttribute("stroke", color);
            line.setAttribute("stroke-width", "1.75");
            this.svgElement.appendChild(line);

            if (showLabels !== false) {
              const mx = (sx + ex) / 2;
              const my = (sy + ey) / 2;
              const score = Math.hypot(mx - targetX, my - targetY);
              if (
                mx > 36 &&
                mx < this.width - 36 &&
                my > 26 &&
                my < this.height - 26 &&
                score < bestScore
              ) {
                bestScore = score;
                bestLabelCandidate = { x: mx, y: my };
              }
            }
          }
        }
      }

      if (showLabels !== false && bestLabelCandidate) {
        const collides = placedLabels.some(
          (p) => Math.hypot(p.x - bestLabelCandidate!.x, p.y - bestLabelCandidate!.y) < 28,
        );
        if (!collides) {
          placedLabels.push(bestLabelCandidate);
          const lbl = document.createElementNS("http://www.w3.org/2000/svg", "text");
          lbl.setAttribute("x", bestLabelCandidate.x.toFixed(1));
          lbl.setAttribute("y", bestLabelCandidate.y.toFixed(1));
          lbl.setAttribute("text-anchor", "middle");
          lbl.setAttribute("dominant-baseline", "middle");
          lbl.setAttribute("font-size", "10.5");
          lbl.setAttribute("font-weight", "700");
          lbl.setAttribute("fill", color);
          lbl.setAttribute("stroke", "#ffffff");
          lbl.setAttribute("stroke-width", "3.2");
          lbl.setAttribute("paint-order", "stroke");
          const rounded = Object.is(level, -0) ? 0 : Number(level.toFixed(2));
          lbl.textContent = `c=${rounded}`;
          this.svgElement.appendChild(lbl);
        }
      }
    }
  }
  
  /**
   * Render a vectorfield2d node
   */
  private renderVectorField2D(node: RenderedVectorFieldNode): void {
    const { xDomain, yDomain, density = 15, color = '#cc0000', vectors = [] } = node;
    const [xMin, xMax] = xDomain;
    const [yMin, yMax] = yDomain;
    const transform = this.createTransform(xMin, xMax, yMin, yMax);
    const dataScale = Math.min(xMax - xMin, yMax - yMin) / Math.max(density, 2) * 0.7;

    for (const { position: [x, y], vector: [vecX, vecY] } of vectors) {
        const magnitude = Math.hypot(vecX, vecY);
        if (!Number.isFinite(magnitude) || magnitude === 0) continue;
        const endX = x + (vecX / magnitude) * dataScale;
        const endY = y + (vecY / magnitude) * dataScale;
        
        // Create line for vector
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", transform.x(x).toString());
        line.setAttribute("y1", transform.y(y).toString());
        line.setAttribute("x2", transform.x(endX).toString());
        line.setAttribute("y2", transform.y(endY).toString());
        line.setAttribute("stroke", color);
        line.setAttribute("stroke-width", "1");
        this.svgElement.appendChild(line);
        
        // Create arrow head (simple polygon)
        const renderedStartX = transform.x(x);
        const renderedStartY = transform.y(y);
        const renderedEndX = transform.x(endX);
        const renderedEndY = transform.y(endY);
        const angle = Math.atan2(renderedEndY - renderedStartY, renderedEndX - renderedStartX);
        const headSize = 3;
        const point1x = renderedEndX - headSize * Math.cos(angle - Math.PI/6);
        const point1y = renderedEndY - headSize * Math.sin(angle - Math.PI/6);
        const point2x = renderedEndX - headSize * Math.cos(angle + Math.PI/6);
        const point2y = renderedEndY - headSize * Math.sin(angle + Math.PI/6);
        
        const head = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        head.setAttribute(
          "points",
          `${renderedEndX},${renderedEndY} ${point1x},${point1y} ${point2x},${point2y}`
        );
        head.setAttribute("fill", color);
        this.svgElement.appendChild(head);
    }
  }
  
  /**
   * Render a plot2d node
   */
  private renderPlot2D(node: Extract<MathMDNode, { type: "plot2d" }> & { points?: number[][] }): void {
    const { points, grid = true, axes = true, label, color = "#0066cc" } = node;
    
    if (!points || points.length === 0) return;
    
    // Calculate bounds from points
    const xValues = points.map(p => p[0]);
    const yValues = points.map(p => p[1]);
    const xMin = Math.min(...xValues);
    const xMax = Math.max(...xValues);
    const yMin = Math.min(...yValues);
    const yMax = Math.max(...yValues);
    
    // Add padding
    const xRange = xMax - xMin;
    const yRange = yMax - yMin;
    const paddingX = xRange * 0.1;
    const paddingY = yRange * 0.1;
    const viewXMin = xMin - paddingX;
    const viewXMax = xMax + paddingX;
    const viewYMin = yMin - paddingY;
    const viewYMax = yMax + paddingY;
    
    // Create transformation from data to SVG coordinates
    const transform = this.createTransform(viewXMin, viewXMax, viewYMin, viewYMax);
    
    // Render grid
    if (grid) {
      this.renderGrid(transform, viewXMin, viewXMax, viewYMin, viewYMax, 0.9);
    }
    
    // Render axes
    if (axes) {
      this.renderAxes(transform, viewXMin, viewXMax, viewYMin, viewYMax);
    }
    
    // Render plot line
    if (points.length >= 2) {
      const pathData = points
        .map(p => `${transform.x(p[0])},${transform.y(p[1])}`)
        .join(" ");
      
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M${pathData}`);
      path.setAttribute("class", "plot-line");
      path.setAttribute("stroke", color);
      this.svgElement.appendChild(path);
    }
    
    // Render label if provided
    if (label) {
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("class", "label");
      text.setAttribute("x", "10");
      text.setAttribute("y", "20");
      text.textContent = label;
      this.svgElement.appendChild(text);
    }
  }
  
  /** Several mathematical vectors in one axis system (the same .bwjm block). */
  private renderVectorStudy2D(
    study: {
      arrows: Array<{
        label: string;
        start: number[];
        end: number[];
        role: "primary" | "secondary" | "result" | "guide";
        dashed?: boolean;
      }>;
    },
    primaryColor?: string,
  ): void {
    const coordinates = study.arrows.flatMap((a) => [a.start, a.end]);
    const xValues = [0, ...coordinates.map((p) => p[0])];
    const yValues = [0, ...coordinates.map((p) => p[1])];
    const x0 = Math.min(...xValues);
    const x1 = Math.max(...xValues);
    const y0 = Math.min(...yValues);
    const y1 = Math.max(...yValues);
    const extent = Math.max(1, x1 - x0, y1 - y0);
    const padding = Math.max(0.75, extent * 0.22);

    // Align bounds to clean 0.5 / 1.0 multiples for 5 axis intervals
    const alignBounds = (minVal: number, maxVal: number): [number, number] => {
      const rawMin = Math.floor((minVal - padding) * 2) / 2;
      const rawMax = Math.ceil((maxVal + padding) * 2) / 2;
      const step = Math.max(0.5, Math.ceil(((rawMax - rawMin) / 5) * 2) / 2);
      return [rawMin, rawMin + step * 5];
    };
    const [viewXMin, viewXMax] = alignBounds(x0, x1);
    const [viewYMin, viewYMax] = alignBounds(y0, y1);

    const transform = this.createTransform(viewXMin, viewXMax, viewYMin, viewYMax);
    this.renderGrid(transform, viewXMin, viewXMax, viewYMin, viewYMax, 0.35);
    this.renderAxes(transform, viewXMin, viewXMax, viewYMin, viewYMax);

    const colors = {
      primary: primaryColor && /^#[\da-f]{6}$/i.test(primaryColor) ? primaryColor : "#2563eb",
      secondary: "#d97706",
      result: "#047857",
      guide: "#64748b",
    };

    const placedLabels: Array<{ x: number; y: number }> = [];

    for (let idx = 0; idx < study.arrows.length; idx++) {
      const segment = study.arrows[idx];
      const color = colors[segment.role];
      const ax = transform.x(segment.start[0]);
      const ay = transform.y(segment.start[1]);
      const bx = transform.x(segment.end[0]);
      const by = transform.y(segment.end[1]);
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);

      // Skip zero-length guide vectors at the origin (e.g., OA when A = (0,0))
      if (len <= 0.5 && segment.role === "guide") {
        continue;
      }

      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      for (const [key, value] of Object.entries({
        x1: ax,
        y1: ay,
        x2: bx,
        y2: by,
      })) {
        line.setAttribute(key, String(value));
      }
      line.setAttribute("stroke", color);
      line.setAttribute("stroke-width", segment.role === "result" ? "3.2" : "2.4");
      if (segment.dashed) line.setAttribute("stroke-dasharray", "6 5");
      const accessibleTitle = document.createElementNS("http://www.w3.org/2000/svg", "title");
      accessibleTitle.textContent = segment.label;
      line.appendChild(accessibleTitle);
      this.svgElement.appendChild(line);

      if (len > 0.5 && !segment.dashed) {
        const ux = dx / len;
        const uy = dy / len;
        const polygon = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        polygon.setAttribute(
          "points",
          [
            [bx, by],
            [bx - 11 * ux - 5 * uy, by - 11 * uy + 5 * ux],
            [bx - 11 * ux + 5 * uy, by - 11 * uy - 5 * ux],
          ]
            .map((p) => p.join(","))
            .join(" "),
        );
        polygon.setAttribute("fill", color);
        this.svgElement.appendChild(polygon);
      } else if (len <= 0.5) {
        const point = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        point.setAttribute("cx", String(bx));
        point.setAttribute("cy", String(by));
        point.setAttribute("r", "4");
        point.setAttribute("fill", color);
        this.svgElement.appendChild(point);
      }

      if (!segment.dashed && len > 0.5) {
        const ux = dx / len;
        const uy = dy / len;
        // Normal vector pointing "above" the segment in SVG space
        let nx = -uy;
        let ny = ux;
        if (ny > 0) {
          nx = -nx;
          ny = -ny;
        }
        const sideSign = segment.role === "secondary" ? -1 : 1;
        const tFrac = segment.role === "result" ? 0.55 : segment.role === "secondary" ? 0.48 : 0.45;
        let lx = ax + dx * tFrac + nx * 14 * sideSign;
        let ly = ay + dy * tFrac + ny * 14 * sideSign;

        // Avoid collision with previously placed labels
        for (const prev of placedLabels) {
          if (Math.hypot(lx - prev.x, ly - prev.y) < 22) {
            lx += nx * 16;
            ly += ny * 16 - 12;
          }
        }
        placedLabels.push({ x: lx, y: ly });

        const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
        label.setAttribute("x", String(Math.round(lx)));
        label.setAttribute("y", String(Math.round(ly)));
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("dominant-baseline", "middle");
        label.setAttribute("fill", color);
        label.setAttribute("font-size", "12.5");
        label.setAttribute("font-weight", "700");
        label.setAttribute("stroke", "#ffffff");
        label.setAttribute("stroke-width", "3.5");
        label.setAttribute("paint-order", "stroke");
        label.textContent = segment.label;
        this.svgElement.appendChild(label);
      }
    }
  }

  /**
   * Render a vector2d node
   */
  private renderVector2D(node: Extract<MathMDNode, { type: "vector2d" }> & { origin: [number, number]; vector: [number, number]; end?: [number, number] }): void {
    const study = (node as typeof node & { study?: Parameters<SVGRenderer["renderVectorStudy2D"]>[0] }).study;
    if (study) {
      this.renderVectorStudy2D(study, node.color);
      return;
    }
    const { origin, vector, label, color = "#cc0000" } = node;
    const end = node.end ?? [origin[0] + vector[0], origin[1] + vector[1]];
    
    // Calculate bounds to include vector and some padding
    const points = [origin, end];
    const xValues = points.map(p => p[0]);
    const yValues = points.map(p => p[1]);
    const xMin = Math.min(...xValues);
    const xMax = Math.max(...xValues);
    const yMin = Math.min(...yValues);
    const yMax = Math.max(...yValues);
    
    // Add padding
    const range = Math.max(xMax - xMin, yMax - yMin) || 1;
    const padding = range * 0.2;
    const viewXMin = xMin - padding;
    const viewXMax = xMax + padding;
    const viewYMin = yMin - padding;
    const viewYMax = yMax + padding;
    
    // Create transformation
    const transform = this.createTransform(viewXMin, viewXMax, viewYMin, viewYMax);
    
    // Render grid and axes (lighter for vectors)
    this.renderGrid(transform, viewXMin, viewXMax, viewYMin, viewYMax, 0.2);
    this.renderAxes(transform, viewXMin, viewXMax, viewYMin, viewYMax);
    
    // Render vector line
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", transform.x(origin[0]).toString());
    line.setAttribute("y1", transform.y(origin[1]).toString());
    line.setAttribute("x2", transform.x(end[0]).toString());
    line.setAttribute("y2", transform.y(end[1]).toString());
    line.setAttribute("stroke", color);
    line.setAttribute("stroke-width", "2");
    this.svgElement.appendChild(line);
    
    // Render vector head (arrow)
    const headSize = Math.min(8, range * 0.05);
    const angle = Math.atan2(vector[1], vector[0]);
    const headX1 = transform.x(end[0]) - headSize * Math.cos(angle - Math.PI/6);
    const headY1 = transform.y(end[1]) - headSize * Math.sin(angle - Math.PI/6);
    const headX2 = transform.x(end[0]) - headSize * Math.cos(angle + Math.PI/6);
    const headY2 = transform.y(end[1]) - headSize * Math.sin(angle + Math.PI/6);
    
    const head = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    head.setAttribute(
      "points",
      `${transform.x(end[0])},${transform.y(end[1])} ${headX1},${headY1} ${headX2},${headY2}`
    );
    head.setAttribute("class", "vector-head");
    head.setAttribute("fill", color);
    this.svgElement.appendChild(head);
    
    // Render label if provided
    if (label) {
      const midX = (origin[0] + end[0]) / 2;
      const midY = (origin[1] + end[1]) / 2;
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("class", "label");
      text.setAttribute("x", transform.x(midX).toString());
      text.setAttribute("y", transform.y(midY).toString());
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("dy", "-0.5em");
      text.textContent = label;
      this.svgElement.appendChild(text);
    }
  }
  
  /**
   * Render a point2d node
   */
  private renderPoint2D(
    node: Extract<MathMDNode, { type: "point2d" }> & {
      x: number;
      y: number;
      label?: string;
      color?: string;
      showProjections?: boolean;
    },
  ): void {
    const { x, y, label = "P", color = "#0284c7", showProjections = true } = node;

    // Ventana simétrica que incluye siempre el origen (0,0) y el punto (x,y) con holgura
    const maxCoord = Math.max(Math.abs(x), Math.abs(y), 4);
    const halfSpan = Math.ceil(maxCoord * 1.45);
    const viewXMin = -halfSpan;
    const viewXMax = halfSpan;
    const viewYMin = -halfSpan;
    const viewYMax = halfSpan;

    const transform = this.createTransform(viewXMin, viewXMax, viewYMin, viewYMax);
    this.renderGrid(transform, viewXMin, viewXMax, viewYMin, viewYMax, 0.35);
    this.renderAxes(transform, viewXMin, viewXMax, viewYMin, viewYMax);

    const px = transform.x(x);
    const py = transform.y(y);
    const ox = transform.x(0);
    const oy = transform.y(0);

    if (showProjections) {
      // Proyecciones ortogonales a los ejes X e Y
      const projX = document.createElementNS("http://www.w3.org/2000/svg", "line");
      projX.setAttribute("x1", px.toString());
      projX.setAttribute("y1", oy.toString());
      projX.setAttribute("x2", px.toString());
      projX.setAttribute("y2", py.toString());
      projX.setAttribute("stroke", "#64748b");
      projX.setAttribute("stroke-width", "1.6");
      projX.setAttribute("stroke-dasharray", "5 4");
      this.svgElement.appendChild(projX);

      const projY = document.createElementNS("http://www.w3.org/2000/svg", "line");
      projY.setAttribute("x1", ox.toString());
      projY.setAttribute("y1", py.toString());
      projY.setAttribute("x2", px.toString());
      projY.setAttribute("y2", py.toString());
      projY.setAttribute("stroke", "#64748b");
      projY.setAttribute("stroke-width", "1.6");
      projY.setAttribute("stroke-dasharray", "5 4");
      this.svgElement.appendChild(projY);

      // Radio vector punteado desde el origen
      const radLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
      radLine.setAttribute("x1", ox.toString());
      radLine.setAttribute("y1", oy.toString());
      radLine.setAttribute("x2", px.toString());
      radLine.setAttribute("y2", py.toString());
      radLine.setAttribute("stroke", color);
      radLine.setAttribute("stroke-width", "1.8");
      radLine.setAttribute("stroke-dasharray", "3 3");
      this.svgElement.appendChild(radLine);

      for (const [axX, axY] of [
        [px, oy],
        [ox, py],
      ] as const) {
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("cx", axX.toString());
        dot.setAttribute("cy", axY.toString());
        dot.setAttribute("r", "3.2");
        dot.setAttribute("fill", "#64748b");
        this.svgElement.appendChild(dot);
      }
    }

    // Punto principal
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", px.toString());
    circle.setAttribute("cy", py.toString());
    circle.setAttribute("r", "5.5");
    circle.setAttribute("fill", color);
    circle.setAttribute("stroke", "#ffffff");
    circle.setAttribute("stroke-width", "1.8");
    this.svgElement.appendChild(circle);

    // Etiqueta con halo blanco y desplazamiento lateral para no chocar con los ejes
    if (label) {
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("class", "label");
      const offsetX = x >= 0 ? 10 : -10;
      const offsetY = y >= 0 ? -10 : 18;
      text.setAttribute("x", (px + offsetX).toString());
      text.setAttribute("y", (py + offsetY).toString());
      text.setAttribute("text-anchor", x >= 0 ? "start" : "end");
      text.setAttribute("fill", color);
      text.setAttribute("font-weight", "700");
      text.setAttribute("stroke", "#ffffff");
      text.setAttribute("stroke-width", "3.5");
      text.setAttribute("paint-order", "stroke");
      text.textContent = label.includes("(") ? label : `${label}(${x}, ${y})`;
      this.svgElement.appendChild(text);
    }
  }
  
  /**
   * Render 2D conic sections (circle, ellipse, parabola, hyperbola) from precomputed conicScene
   */
  private renderConic(
    node: Extract<MathMDNode, { type: "conic" }> & {
      conicScene?: {
        conicType: string;
        xDomain: [number, number];
        yDomain: [number, number];
        curves: Array<{ points: Array<[number, number]>; color: string; dashed?: boolean }>;
        guides: Array<{ points: Array<[number, number]>; color: string; dashed?: boolean; label?: string }>;
        markers: Array<{ point: [number, number]; color: string; label: string }>;
        error?: string;
      };
    },
  ): void {
    const scene = node.conicScene;
    if (!scene) {
      this.renderPlaceholder(node);
      return;
    }
    if (scene.error) {
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("class", "label");
      text.setAttribute("x", "24");
      text.setAttribute("y", "36");
      text.setAttribute("fill", "#dc2626");
      text.textContent = scene.error;
      this.svgElement.appendChild(text);
      return;
    }

    const padding = 20;
    const plotWidth = Math.max(1, this.width - 2 * padding);
    const plotHeight = Math.max(1, this.height - 2 * padding);
    const aspect = plotWidth / plotHeight;

    let [xMin, xMax] = scene.xDomain;
    let [yMin, yMax] = scene.yDomain;
    const xSpan = Math.max(1e-6, xMax - xMin);
    const ySpan = Math.max(1e-6, yMax - yMin);
    const xMid = (xMin + xMax) / 2;
    const yMid = (yMin + yMax) / 2;

    if (xSpan / ySpan < aspect) {
      const adjustedHalfX = (ySpan * aspect) / 2;
      xMin = xMid - adjustedHalfX;
      xMax = xMid + adjustedHalfX;
    } else {
      const adjustedHalfY = xSpan / aspect / 2;
      yMin = yMid - adjustedHalfY;
      yMax = yMid + adjustedHalfY;
    }

    const transform = this.createTransform(xMin, xMax, yMin, yMax);
    this.renderGrid(transform, xMin, xMax, yMin, yMax, 0.45);
    this.renderAxes(transform, xMin, xMax, yMin, yMax);

    for (const guide of scene.guides) {
      if (guide.points.length < 2) continue;
      const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      polyline.setAttribute(
        "points",
        guide.points.map(([px, py]) => `${transform.x(px)},${transform.y(py)}`).join(" "),
      );
      polyline.setAttribute("fill", "none");
      polyline.setAttribute("stroke", guide.color);
      polyline.setAttribute("stroke-width", "1.4");
      if (guide.dashed) polyline.setAttribute("stroke-dasharray", "5 4");
      this.svgElement.appendChild(polyline);
    }

    for (const curve of scene.curves) {
      const valid = curve.points.filter(
        ([px, py]) => Number.isFinite(px) && Number.isFinite(py),
      );
      if (valid.length < 2) continue;
      const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      polyline.setAttribute(
        "points",
        valid.map(([px, py]) => `${transform.x(px)},${transform.y(py)}`).join(" "),
      );
      polyline.setAttribute("fill", "none");
      polyline.setAttribute("stroke", curve.color);
      polyline.setAttribute("stroke-width", "2.5");
      if (curve.dashed) polyline.setAttribute("stroke-dasharray", "5 4");
      this.svgElement.appendChild(polyline);
    }

    for (const marker of scene.markers) {
      const [mx, my] = marker.point;
      if (!Number.isFinite(mx) || !Number.isFinite(my)) continue;
      const cx = transform.x(mx);
      const cy = transform.y(my);
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", cx.toString());
      circle.setAttribute("cy", cy.toString());
      circle.setAttribute("r", "4.2");
      circle.setAttribute("fill", marker.color);
      circle.setAttribute("stroke", "#ffffff");
      circle.setAttribute("stroke-width", "1.2");
      this.svgElement.appendChild(circle);

      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("class", "label");
      label.setAttribute("x", (cx + 7).toString());
      label.setAttribute("y", (cy - 6).toString());
      label.setAttribute("fill", marker.color);
      label.setAttribute("font-weight", "600");
      label.textContent = marker.label;
      this.svgElement.appendChild(label);
    }
  }

  /**
   * Render placeholder for unsupported nodes
   */
  private renderPlaceholder(node: MathMDNode): void {
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("class", "label");
    text.setAttribute("x", "50%");
    text.setAttribute("y", "50%");
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "middle");
    text.setAttribute("font-size", "16");
    text.setAttribute("fill", "#999");
    text.textContent = `[Unsupported node type: ${node.type}]`;
    this.svgElement.appendChild(text);
  }
  
  /**
   * Create coordinate transformation from data space to SVG space
   */
  private createTransform(xMin: number, xMax: number, yMin: number, yMax: number): {
    x: (dataX: number) => number;
    y: (dataY: number) => number;
  } {
    const width = this.width;
    const height = this.height;
    const padding = 20; // pixels
    
    const plotWidth = width - 2 * padding;
    const plotHeight = height - 2 * padding;
    
    const xScale = plotWidth / (xMax - xMin);
    const yScale = plotHeight / (yMax - yMin); // Note: SVG y increases downward
    
    return {
      x: (dataX: number) => padding + (dataX - xMin) * xScale,
      y: (dataY: number) => height - padding - (dataY - yMin) * yScale
    };
  }
  
  /**
   * Render grid lines
   */
  private renderGrid(
    transform: { x: (x: number) => number; y: (y: number) => number },
    xMin: number, xMax: number,
    yMin: number, yMax: number,
    opacity: number = 0.85
  ): void {
    // Vertical grid lines
    const tickCount = 10;
    for (let i = 0; i <= tickCount; i++) {
      const x = xMin + (xMax - xMin) * (i / tickCount);
      const x1 = transform.x(x);
      const y1 = transform.y(yMin);
      const y2 = transform.y(yMax);
      
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", x1.toString());
      line.setAttribute("y1", y1.toString());
      line.setAttribute("x2", x1.toString());
      line.setAttribute("y2", y2.toString());
      line.setAttribute("class", "grid");
      line.setAttribute("stroke", "#cbd5e1");
      line.setAttribute("stroke-opacity", opacity.toString());
      this.svgElement.appendChild(line);
    }
    
    // Horizontal grid lines
    for (let i = 0; i <= tickCount; i++) {
      const y = yMin + (yMax - yMin) * (i / tickCount);
      const x1 = transform.x(xMin);
      const y1 = transform.y(y);
      const x2 = transform.x(xMax);
      const y2 = y1;
      
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", x1.toString());
      line.setAttribute("y1", y1.toString());
      line.setAttribute("x2", x2.toString());
      line.setAttribute("y2", y2.toString());
      line.setAttribute("class", "grid");
      line.setAttribute("stroke", "#cbd5e1");
      line.setAttribute("stroke-opacity", opacity.toString());
      this.svgElement.appendChild(line);
    }
  }
  
  /**
   * Render axes with labels and ticks
   */
  private renderAxes(
    transform: { x: (x: number) => number; y: (y: number) => number },
    xMin: number, xMax: number,
    yMin: number, yMax: number
  ): void {
    // X axis
    const xAxisY = transform.y(0);
    if (0 >= yMin && 0 <= yMax) {
      const xAxis = document.createElementNS("http://www.w3.org/2000/svg", "line");
      xAxis.setAttribute("x1", transform.x(xMin).toString());
      xAxis.setAttribute("y1", xAxisY.toString());
      xAxis.setAttribute("x2", transform.x(xMax).toString());
      xAxis.setAttribute("y2", xAxisY.toString());
      xAxis.setAttribute("class", "axis");
      this.svgElement.appendChild(xAxis);
    }
    
    // Y axis
    const yAxisX = transform.x(0);
    if (0 >= xMin && 0 <= xMax) {
      const yAxis = document.createElementNS("http://www.w3.org/2000/svg", "line");
      yAxis.setAttribute("x1", yAxisX.toString());
      yAxis.setAttribute("y1", transform.y(yMin).toString());
      yAxis.setAttribute("x2", yAxisX.toString());
      yAxis.setAttribute("y2", transform.y(yMax).toString());
      yAxis.setAttribute("class", "axis");
      this.svgElement.appendChild(yAxis);
    }
    
    if (0 >= yMin && 0 <= yMax) {
      const xIntervals = Math.min(5, Math.max(1, Math.floor((transform.x(xMax) - transform.x(xMin)) / 72)));
      const labelY = xAxisY < 28 ? xAxisY + 17 : xAxisY - 10;
      for (let i = 0; i <= xIntervals; i++) {
        const x = xMin + (xMax - xMin) * (i / xIntervals);
        const xPos = transform.x(x);
        const tickLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
        tickLine.setAttribute("x1", xPos.toString());
        tickLine.setAttribute("y1", (xAxisY - 3).toString());
        tickLine.setAttribute("x2", xPos.toString());
        tickLine.setAttribute("y2", (xAxisY + 3).toString());
        tickLine.setAttribute("class", "axis");
        this.svgElement.appendChild(tickLine);

        if (Math.abs(x) > 1e-6) {
          const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
          text.setAttribute("class", "label");
          text.setAttribute("x", xPos.toString());
          text.setAttribute("y", labelY.toString());
          text.setAttribute("text-anchor", i === 0 ? "start" : i === xIntervals ? "end" : "middle");
          text.textContent = Math.abs(x) >= 1e4 ? x.toExponential(1) : Number(x.toFixed(2)).toString();
          this.svgElement.appendChild(text);
        }
      }
    }

    if (0 >= xMin && 0 <= xMax) {
      const yIntervals = Math.min(5, Math.max(1, Math.floor((transform.y(yMin) - transform.y(yMax)) / 32)));
      const labelOnRight = yAxisX < 60;
      const labelX = yAxisX + (labelOnRight ? 10 : -10);
      for (let i = 0; i <= yIntervals; i++) {
        const y = yMin + (yMax - yMin) * (i / yIntervals);
        const yPos = transform.y(y);
        const tickLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
        tickLine.setAttribute("x1", (yAxisX - 3).toString());
        tickLine.setAttribute("y1", yPos.toString());
        tickLine.setAttribute("x2", (yAxisX + 3).toString());
        tickLine.setAttribute("y2", yPos.toString());
        tickLine.setAttribute("class", "axis");
        this.svgElement.appendChild(tickLine);

        if (Math.abs(y) > 1e-6) {
          const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
          text.setAttribute("class", "label");
          text.setAttribute("x", labelX.toString());
          text.setAttribute("y", yPos.toString());
          text.setAttribute("text-anchor", labelOnRight ? "start" : "end");
          text.textContent = Math.abs(y) >= 1e4 ? y.toExponential(1) : Number(y.toFixed(2)).toString();
          this.svgElement.appendChild(text);
        }
      }
    }
  }
  
  /**
   * Get the SVG element for external manipulation
   */
  getElement(): SVGSVGElement {
    return this.svgElement;
  }
  
  /**
   * Resize the SVG renderer
   */
  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.svgElement.setAttribute("width", width.toString());
    this.svgElement.setAttribute("height", height.toString());
    this.svgElement.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }
}
