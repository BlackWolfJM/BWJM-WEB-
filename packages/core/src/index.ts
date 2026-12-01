import { MathMDDocument, MathMDNode, type GraphParameter, type CrossProductNode, DocumentManifest } from "@mathmd/ast";
import { 
  compileExpression, 
  evaluateExpression, 
  sample1D, 
  sampleSurface,
  sampleParametricTrajectory,
  computeKinematics,
  generateFunctionTable,
  summarizeColumn,
  fitLinearRegression,
  sampleParametric2D,
  samplePolar2D,
  sampleFlow2D,
  computeCalculusViz,
  computeCrossProductScene,
  computeCrossProductStudy,
  describeCrossProductDeterminant,
  computeParallelepipedVolume,
  computeCollapseStudy,
  interpolateCollapseVector,
  isFiniteVector,
  extractFreeParameters,
  computeVectorStudy,
  computeConicScene,
  describeMathMDNodeHeader,
  buildStructuredNodeReport,
  buildTrajectoryReadoutData,
} from "@mathmd/math";
import type {
  Vector3D,
  ParallelepipedVolumeInfo,
  CollapseStudy,
  MathMDNodeHeaderInfo,
  StructuredNodeReport,
  TrajectoryReadoutData,
} from "@mathmd/math";

export class MathMDCore {
  private document: MathMDDocument;
  private variables: Map<string, number> = new Map();
  private dependencyMap: Map<string, Set<string>> = new Map(); // variable -> nodes that depend on it
  private reverseDependencyMap: Map<string, Set<string>> = new Map(); // node -> variables it depends on
  private nodeCache: Map<string, any> = new Map(); // cached rendered results
  /** Local graph parameters never leak into a different chart with the same symbol. */
  private localParameters: Map<string, Map<string, number>> = new Map();
  
  constructor(document: MathMDDocument) {
    this.document = document;
    this.initialize();
    this.applyManifest();
  }
  
  /** Returns the document manifest if present */
  getManifest(): DocumentManifest | undefined {
    return this.document.manifest;
  }

  /** Applies initial conditions from manifest to restore exact document state */
  private applyManifest(): void {
    const manifest = this.document.manifest;
    if (!manifest?.initialConditions) return;

    // Restore graph parameters
    if (manifest.initialConditions.graphParameters) {
      for (const [nodeId, params] of Object.entries(manifest.initialConditions.graphParameters)) {
        if (this.localParameters.has(nodeId)) {
          for (const [name, value] of Object.entries(params)) {
            this.localParameters.get(nodeId)?.set(name, value);
          }
        }
      }
    }

    // Restore timeline positions
    if (manifest.initialConditions.timelinePositions) {
      for (const [name, value] of Object.entries(manifest.initialConditions.timelinePositions)) {
        if (this.variables.has(name)) {
          this.variables.set(name, value);
        }
      }
    }

    // Camera state would be applied by the renderer when scene is created
  }

  private initialize() {
    this.document.children.forEach(node => {
      if ("paramControls" in node && node.paramControls?.enabled) {
        this.localParameters.set(node.id, new Map(
          node.paramControls.parameters.map(parameter => [parameter.name, parameter.default])));
      }
      if (node.type === "slider") {
        this.variables.set(node.name, node.default);
      }
      if (node.type === "checkbox") {
        this.variables.set(node.name, node.default ? 1 : 0);
      }
      if (node.type === "timeline") {
        this.variables.set(node.name, node.default ?? node.domain[0]);
      }
    });
    // Si una gráfica temporal está animada pero el documento no declaró un bloque ```timeline``` explícito,
    // registramos automáticamente la variable temporal "t" para que el reproductor pueda animar la partícula.
    if (!this.variables.has("t")) {
      for (const node of this.document.children) {
        const needsImplicitTime =
          (node.type === "parametric2d" && node.animated !== false) ||
          (node.type === "polar2d" && node.animated === true) ||
          (node.type === "curve3d" && node.animated === true) ||
          (node.type === "surface3d" && node.animated === true && /\bt\b/.test(node.equation)) ||
          (node.type === "flow2d" && node.showParticles !== false) ||
          node.type === "trajectory" ||
          node.type === "particle" ||
          node.type === "frame";
        if (needsImplicitTime) {
          const initialT =
            "tDomain" in node && Array.isArray(node.tDomain)
              ? node.tDomain[0]
              : "thetaDomain" in node && Array.isArray(node.thetaDomain)
                ? node.thetaDomain[0]
                : 0;
          this.variables.set("t", initialT);
          break;
        }
      }
    }
    // Legacy graphs can contain free symbols without slider blocks.
    // Display them with explicitly documented provisional value 1 rather than crashing
    // the entire scientific editor; activating graph controls persists the real defaults.
    this.document.children.forEach(node => {
      if (!("paramControls" in node) || !node.paramControls ||
        node.paramControls.enabled) return;
      let expressions: string[] = [];
      switch (node.type) {
        case "plot2d": case "surface3d": expressions=[node.equation]; break;
        case "curve3d": expressions=[node.x,node.y,node.z]; break;
        case "parametric2d": expressions=[node.x,node.y]; break;
        case "polar2d": expressions=[node.r.replace(/θ/g, "theta")]; break;
        case "vectorfield2d": case "flow2d": expressions=[...node.field]; break;
        case "calculusviz": expressions=[
          node.f,node.g,node.integrand,node.paramX,node.paramY,
          node.fieldP,node.fieldQ,node.reverseLower,node.reverseUpper,
        ].filter((value):value is string=>typeof value==="string"); break;
        default: break;
      }
      if (!expressions.length) return;
      try {
        const unknowns=extractFreeParameters(expressions)
          .filter(name => !this.variables.has(name));
        if (unknowns.length) this.localParameters.set(node.id,
          new Map(unknowns.map(name => [name,1])));
      } catch { /* invalid expressions are reported by their own graph renderer */ }
    });

    this.buildDependencyGraph();
  }

  private buildDependencyGraph() {
    this.dependencyMap.clear();
    this.reverseDependencyMap.clear();
    
    this.variables.forEach((_, name) => {
      this.dependencyMap.set(name, new Set());
    });
    
    this.document.children.forEach(node => {
      const nodeId = node.id;
      const dependencies = this.extractDependencies(node);
      
      this.reverseDependencyMap.set(nodeId, new Set(dependencies));
      
      dependencies.forEach(dep => {
        if (!this.dependencyMap.has(dep)) {
          this.dependencyMap.set(dep, new Set());
        }
        this.dependencyMap.get(dep)!.add(nodeId);
      });
    });
  }
  
  private extractDependencies(node: MathMDNode): string[] {
    const deps: string[] = [];
    
    const extractVarsFromStr = (str: string) => {
      const varMatches = str.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
      return varMatches.filter(name => this.variables.has(name));
    };
    
    switch (node.type) {
      case "plot2d":
        deps.push(...extractVarsFromStr(node.equation));
        break;
        
      case "surface3d":
        deps.push(...extractVarsFromStr(node.equation));
        break;
        
      case "vector2d":
        if (Array.isArray(node.origin)) {
          node.origin.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        if (Array.isArray(node.vector)) {
          node.vector.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        if (typeof node.factor === "string") deps.push(node.factor);
        if (typeof node.secondFactor === "string") deps.push(node.secondFactor);
        break;
        
      case "vector3d":
        if (Array.isArray(node.origin)) {
          node.origin.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        if (Array.isArray(node.vector)) {
          node.vector.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        if (typeof node.factor === "string") deps.push(node.factor);
        if (typeof node.secondFactor === "string") deps.push(node.secondFactor);
        break;
        
      case "curve3d":
      case "trajectory":
        deps.push(...extractVarsFromStr(node.x));
        deps.push(...extractVarsFromStr(node.y));
        if (node.z) deps.push(...extractVarsFromStr(node.z));
        break;
        
      case "vectorfield2d":
      case "field":
        if (node.type === "vectorfield2d") {
          deps.push(...extractVarsFromStr(node.field[0]));
          deps.push(...extractVarsFromStr(node.field[1]));
        } else {
          node.components.forEach(comp => deps.push(...extractVarsFromStr(comp)));
        }
        break;
        
      case "gradient":
        deps.push(...extractVarsFromStr(node.function));
        break;
        
      case "tangentplane":
        deps.push(...extractVarsFromStr(node.function));
        break;
        
      case "contour":
        deps.push(...extractVarsFromStr(node.function));
        break;
        
      case "vectorarrow":
        if (Array.isArray(node.origin)) {
          node.origin.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        if (Array.isArray(node.vector)) {
          node.vector.forEach(val => {
            if (typeof val === 'string') {
              deps.push(...extractVarsFromStr(val));
            }
          });
        }
        break;
        
      case "calculusviz": {
        [
          node.f, node.g, node.integrand, node.paramX, node.paramY,
          node.fieldP, node.fieldQ, node.reverseLower, node.reverseUpper,
        ].forEach(expression => { if(expression) deps.push(...extractVarsFromStr(expression)); });
        if (node.mode === "riemann") {
          if (typeof node.partitions === "string") deps.push(node.partitions);
          if (node.upperBound) deps.push(node.upperBound);
        }
        break;
      }
      case "flow2d": {
        node.field.forEach(expression => deps.push(...extractVarsFromStr(expression)));
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        const name = temporal?.type === "timeline" ? temporal.name : (node.timelineRef ?? "t");
        if (this.variables.has(name)) deps.push(name);
        break;
      }

      case "parametric2d": {
        deps.push(...extractVarsFromStr(node.x), ...extractVarsFromStr(node.y));
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        const name = temporal?.type === "timeline" ? temporal.name : (node.timelineRef ?? "t");
        if (this.variables.has(name)) deps.push(name);
        break;
      }

      case "polar2d": {
        deps.push(...extractVarsFromStr(node.r.replace(/θ/g, "theta")));
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        const name = temporal?.type === "timeline" ? temporal.name : (node.timelineRef ?? "t");
        if (this.variables.has(name)) deps.push(name);
        break;
      }

      case "functiontable":
        node.expressions.forEach(expression => deps.push(...extractVarsFromStr(expression)));
        break;

      case "datachart":
      case "statistics": {
        const table = this.document.children.find(c => c.id === node.tableRef);
        if (table?.type === "functiontable") deps.push(...this.extractDependencies(table));
        break;
      }

      case "particle":
      case "frame": {
        let timeVar = "t";
        if (node.timelineRef) {
          if (this.variables.has(node.timelineRef)) {
            timeVar = node.timelineRef;
          } else {
            const tl = this.document.children.find(c => c.type === "timeline" && c.id === node.timelineRef) as any;
            if (tl && tl.name) {
              timeVar = tl.name;
            }
          }
        }
        if (this.variables.has(timeVar)) {
          deps.push(timeVar);
        }

        if (node.trajectoryRef) {
          const traj = this.document.children.find(c => c.id === node.trajectoryRef);
          if (traj) {
            deps.push(...this.extractDependencies(traj));
          }
        }
        break;
      }
      case "region":
      case "camera":
        break;
        
      case "timeline":
        break;
        
      default:
        break;
    }
    
    return [...new Set(deps)]; // Remove duplicates
  }
  
  getVariable(name: string): number | undefined {
    return this.variables.get(name);
  }
  
  setVariable(name: string, value: number): string[] {
    if (!this.variables.has(name)) {
      throw new Error(`Unknown variable: ${name}`);
    }
    
    const oldValue = this.variables.get(name)!;
    if (oldValue === value) {
      return []; // No change
    }
    
    this.variables.set(name, value);
    
    const affectedNodes = this.dependencyMap.get(name) || new Set();
    affectedNodes.forEach(nodeId => {
      this.nodeCache.delete(nodeId);
    });
    
    return Array.from(affectedNodes);
  }
  
  /** Parameter values for a single graph, independent of document-wide sliders. */
  getGraphParameters(nodeId: string): Record<string, number> {
    return Object.fromEntries(this.localParameters.get(nodeId) ?? new Map<string, number>());
  }

  getGraphScope(nodeId: string): Record<string, number> {
    return { ...this.getVariables(), ...this.getGraphParameters(nodeId) };
  }

  setGraphParameter(nodeId: string, name: string, value: number): boolean {
    const node = this.document.children.find(item => item.id === nodeId);
    const config = node && "paramControls" in node ? node.paramControls : undefined;
    const parameter: GraphParameter | undefined = config?.enabled
      ? config.parameters.find(item => item.name === name) : undefined;
    if (!parameter || !Number.isFinite(value) ||
      value < parameter.min || value > parameter.max) return false;
    if (parameter.integer && !Number.isInteger(value)) return false;
    const locals = this.localParameters.get(nodeId);
    if (!locals || locals.get(name) === value) return false;
    locals.set(name,value);
    this.nodeCache.delete(nodeId);
    return true;
  }

  getNodeData(nodeId: string): any {
    if (this.nodeCache.has(nodeId)) {
      return this.nodeCache.get(nodeId);
    }
    
    const node = this.document.children.find(n => n.id === nodeId);
    if (!node) {
      throw new Error(`Node not found: ${nodeId}`);
    }
    
    const processed = this.processNode(node);
    this.nodeCache.set(nodeId, processed);
    return processed;
  }
  
  private processNode(node: MathMDNode): any {
    const scope: Record<string, number> = {};
    this.variables.forEach((value, name) => {
      scope[name] = value;
    });
    this.localParameters.get(node.id)?.forEach((value, name) => {
      scope[name] = value;
    });

    switch (node.type) {
      case "calculusviz":
        try {
          const samples = this.localParameters.get(node.id)?.get("n");
          const input = samples === undefined ? node : {
            ...node, samples: Math.max(30, Math.min(300, Math.round(samples))),
          };
          return { ...node, ...computeCalculusViz(input, scope), scope };
        } catch (error) {
          return { ...node, scope, error: error instanceof Error ? error.message : String(error) };
        }

      case "flow2d": {
        let timeName = node.timelineRef ?? "t";
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        if (temporal?.type === "timeline") timeName = temporal.name;
        const currentT = Math.min(node.tMax, Math.max(0, this.variables.get(timeName) ?? 0));
        return { ...node, ...sampleFlow2D(node.field, node.seeds, node.tMax,
          node.stepSize ?? 0.04, scope, node.xDomain, node.yDomain), currentT };
      }

      case "parametric2d": {
        let timeName = node.timelineRef ?? "t";
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        if (temporal?.type === "timeline") timeName = temporal.name;
        const currentT = Math.min(node.tDomain[1], Math.max(node.tDomain[0],
          this.variables.get(timeName) ?? node.tDomain[0]));
        return { ...node, ...sampleParametric2D(
          { x: node.x, y: node.y, domain: node.tDomain, samples: node.samples ?? 200 }, currentT, scope),
          currentT, scope };
      }

      case "polar2d": {
        let timeName = node.timelineRef ?? "t";
        const temporal = this.document.children.find(item => item.id === node.timelineRef && item.type === "timeline");
        if (temporal?.type === "timeline") timeName = temporal.name;
        const currentTheta = Math.min(
          node.thetaDomain[1],
          Math.max(node.thetaDomain[0], this.variables.get(timeName) ?? node.thetaDomain[0]),
        );
        return {
          ...node,
          ...samplePolar2D(
            { r: node.r, thetaDomain: node.thetaDomain, samples: node.samples ?? 240 },
            currentTheta,
            scope,
          ),
          currentTheta,
          scope,
        };
      }

      case "datatable":
        return node;

      case "functiontable":
        return { ...node, ...generateFunctionTable(node, scope) };

      case "datachart": {
        const tableNode = this.document.children.find(item => item.id === node.tableRef);
        if (!tableNode || (tableNode.type !== "datatable" && tableNode.type !== "functiontable")) {
          return { ...node, error: "Referenced data table does not exist" };
        }
        const table = this.getNodeData(tableNode.id);
        const xIdx = table.columns.indexOf(node.xColumn);
        const yIdx = node.yColumn ? table.columns.indexOf(node.yColumn) : -1;
        if (xIdx < 0 || (node.yColumn && yIdx < 0)) return { ...node, error: "Requested column does not exist" };
        const rows: Array<Array<string | number | boolean | null>> = table.rows;
        const x = rows.map(row => row[xIdx]);
        const y = yIdx >= 0 ? rows.map(row => row[yIdx]) : [];
        const pairs = rows.map(row => [row[xIdx], yIdx >= 0 ? row[yIdx] : null]);
        const numbers = pairs.filter(pair => typeof pair[0] === "number" && typeof pair[1] === "number") as number[][];
        const trend = node.trendline && numbers.length >= 2
          ? fitLinearRegression(numbers.map(pair => pair[0]), numbers.map(pair => pair[1])) : null;
        return { ...node, chartX: x, chartY: y, trend };
      }

      case "statistics": {
        const tableNode = this.document.children.find(item => item.id === node.tableRef);
        if (!tableNode || (tableNode.type !== "datatable" && tableNode.type !== "functiontable")) {
          return { ...node, error: "Referenced data table does not exist" };
        }
        const table = this.getNodeData(tableNode.id);
        const column = table.columns.indexOf(node.column);
        const second = node.pairedColumn ? table.columns.indexOf(node.pairedColumn) : -1;
        if (column < 0 || (node.pairedColumn && second < 0)) return { ...node, error: "Requested column does not exist" };
        const numbers = table.rows.map((r: Array<string | number | boolean | null>) => r[column]).filter((v: unknown): v is number => typeof v === "number" && Number.isFinite(v));
        const pair = second >= 0 ? table.rows.filter((r: Array<string | number | boolean | null>) =>
          typeof r[column] === "number" && typeof r[second] === "number") : [];
        const regression = second >= 0 && pair.length >= 2
          ? fitLinearRegression(pair.map((r: Array<string | number | boolean | null>) => r[column] as number), pair.map((r: Array<string | number | boolean | null>) => r[second] as number)) : null;
        return { ...node, summary: summarizeColumn(numbers), regression };
      }

      case "plot2d": {
        const compiled = compileExpression(node.equation);
        const sampled = sample1D(
          node.equation, 
          node.xDomain, 
          100,
          scope
        );
        
        return {
          ...node,
          type: "plot2d",
          points: sampled.x.map((x, i) => [x, sampled.y[i]]),
          compiledExpression: compiled,
          scope
        };
      }
      
      case "surface3d": {
        const sampled = sampleSurface(
          node.equation,
          node.xDomain,
          node.yDomain,
          node.samples ?? 50,
          node.samples ?? 50,
          scope
        );
        
        return {
          ...node,
          type: "surface3d",
          points: sampled,
          compiledExpression: compileExpression(node.equation),
          scope
        };
      }
      
      case "vector2d":
      case "vector3d": {
        const n = node.type === "vector2d" ? 2 : 3;
        const origin = this.resolveArray(node.origin, scope) ?? Array(n).fill(0);
        const vector = this.resolveArray(node.vector, scope) ?? Array(n).fill(0);
        const data = {
          ...node, origin, vector, end: origin.map((x,i) => x + vector[i])
        };
        if (!node.mode) return data; // Legacy vector files remain unchanged.
        try {
          const resolveFactor = (value: number | string | undefined): number | undefined => {
            if (typeof value !== "string") return value;
            if (!Object.prototype.hasOwnProperty.call(scope,value))
              throw new Error("Parámetro no declarado: " + value);
            return scope[value];
          };
          const study = computeVectorStudy({
            mode: node.mode, origin, vector,
            other: node.other, third: node.third,
            factor: resolveFactor(node.factor),
            secondFactor: resolveFactor(node.secondFactor),
          });
          return { ...data, study };
        } catch (error) {
          return { ...data, error: error instanceof Error ? error.message : String(error) };
        }
      }

      case "crossproduct": {
        const crossNode = node as CrossProductNode;
        const crossStudy = computeCrossProductStudy(
          crossNode.u,
          crossNode.v,
          crossNode.reverseOrder,
          Boolean(crossNode.showSteps && crossNode.showDeterminant),
          crossNode.w,
          crossNode.showIdentities,
          crossNode.origin,
        );
        
        // Manejo de animación de colapso
        let effectiveW = crossNode.w;
        let collapseInfo: CollapseStudy | undefined;
        if (crossNode.w && crossNode.showCollapse && crossNode.collapseFactor !== undefined) {
          const factor = Math.max(0, Math.min(1, crossNode.collapseFactor));
          const target = crossNode.collapseTarget ?? "coplanar";
          collapseInfo = computeCollapseStudy(crossNode.u, crossNode.v, crossNode.w, factor, target);
          effectiveW = collapseInfo.currentW;
        }
        
        const crossScene = crossStudy?.scene ?? computeCrossProductScene(crossNode.u, crossNode.v, crossNode.reverseOrder, effectiveW, crossNode.origin);
        const crossDeterminant = crossNode.showDeterminant
          ? describeCrossProductDeterminant(crossNode.u, crossNode.v, crossScene, crossNode.reverseOrder)
          : undefined;
        const volumeInfo = effectiveW && crossNode.showVolume !== false
          ? (isFiniteVector(effectiveW, 3)
              ? computeParallelepipedVolume(crossNode.u, crossNode.v, effectiveW)
              : undefined)
          : undefined;
        return { ...node, crossScene, crossStudy, crossDeterminant, volumeInfo, collapseInfo, effectiveW };
      }

      case "curve3d": {
        const tCount = 100;
        const [tMin, tMax] = node.tDomain;
        const points: number[][] = [];
        
        for (let i = 0; i <= tCount; i++) {
          const t = tMin + (i / tCount) * (tMax - tMin);
          const scopeWithT = { ...scope, t };
          
          const x = evaluateExpression(compileExpression(node.x), scopeWithT);
          const y = evaluateExpression(compileExpression(node.y), scopeWithT);
          const z = evaluateExpression(compileExpression(node.z), scopeWithT);
          
          points.push([x, y, z]);
        }
        
        return {
          ...node,
          type: "curve3d",
          points,
          scope
        };
      }
      
      case "vectorfield2d": {
        const density = node.density ?? 15;
        const [xMin, xMax] = node.xDomain;
        const [yMin, yMax] = node.yDomain;
        
        const vectors: {
          position: [number, number];
          vector: [number, number];
        }[] = [];
        
        const cols = density;
        const rows = density;
        
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const x = xMin + (col / (cols - 1)) * (xMax - xMin);
            const y = yMin + (row / (rows - 1)) * (yMax - yMin);
            
            const scopeWithXY = { ...scope, x, y };
            
            const fx = evaluateExpression(compileExpression(node.field[0]), scopeWithXY);
            const fy = evaluateExpression(compileExpression(node.field[1]), scopeWithXY);
            
            vectors.push({
              position: [x, y],
              vector: [fx, fy]
            });
          }
        }
        
        return {
          ...node,
          type: "vectorfield2d",
          vectors
        };
      }
      
      case "gradient": {
        const [x, y] = node.point;
        const scopeWithPoint = { ...scope, x, y };
        
        const h = 1e-5;
        
        const fxPlus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, x: x + h });
        const fxMinus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, x: x - h });
        const dfdx = (fxPlus - fxMinus) / (2 * h);
        
        const fyPlus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, y: y + h });
        const fyMinus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, y: y - h });
        const dfdy = (fyPlus - fyMinus) / (2 * h);
        
        const fValue = evaluateExpression(compileExpression(node.function), scopeWithPoint);
        
        return {
          ...node,
          type: "gradient",
          point: [x, y],
          functionValue: fValue,
          gradient: [dfdx, dfdy],
          magnitude: Math.sqrt(dfdx * dfdx + dfdy * dfdy)
        };
      }
      
      case "tangentplane": {
        const [x0, y0] = node.point;
        const scopeWithPoint = { ...scope, x: x0, y: y0 };
        
        const h = 1e-5;
        
        const fxPlus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, x: x0 + h });
        const fxMinus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, x: x0 - h });
        const dfdx = (fxPlus - fxMinus) / (2 * h);
        
        const fyPlus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, y: y0 + h });
        const fyMinus = evaluateExpression(compileExpression(node.function), { ...scopeWithPoint, y: y0 - h });
        const dfdy = (fyPlus - fyMinus) / (2 * h);
        
        const fValue = evaluateExpression(compileExpression(node.function), scopeWithPoint);
        
        return {
          ...node,
          type: "tangentplane",
          point: [x0, y0],
          functionValue: fValue,
          gradient: [dfdx, dfdy],
          tangentPlaneFunc: (x: number, y: number) => 
            fValue + dfdx * (x - x0) + dfdy * (y - y0)
        };
      }
      
      case "slider":
        return {
          ...node,
          type: "slider",
          value: this.variables.get(node.name) ?? node.default
        };
        
      case "checkbox":
        return {
          ...node,
          type: "checkbox",
          value: this.variables.get(node.name as string) ?? !!node.default
        };
        
      case "point2d": {
        return {
          ...node,
          type: "point2d",
          x: typeof node.x === 'number' ? node.x : 
                evaluateExpression(compileExpression(node.x as string), scope),
          y: typeof node.y === 'number' ? node.y : 
                evaluateExpression(compileExpression(node.y as string), scope)
        };
      }
      
      case "point3d": {
        return {
          ...node,
          type: "point3d",
          x: typeof node.x === 'number' ? node.x : 
                evaluateExpression(compileExpression(node.x as string), scope),
          y: typeof node.y === 'number' ? node.y : 
                evaluateExpression(compileExpression(node.y as string), scope),
          z: typeof node.z === 'number' ? node.z : 
                evaluateExpression(compileExpression(node.z as string), scope)
        };
      }
      
      case "contour": {
        const surface = sampleSurface(node.function, node.xDomain, node.yDomain, 50, 50, scope);
        const finiteValues = surface.z.flat().filter(Number.isFinite);
        const minimum = finiteValues.length > 0 ? Math.min(...finiteValues) : 0;
        const maximum = finiteValues.length > 0 ? Math.max(...finiteValues) : 0;
        const count = typeof node.levels === "number" ? node.levels : 10;
        const levels = Array.isArray(node.levels)
          ? node.levels
          : Array.from({ length: count }, (_, index) =>
              minimum + ((index + 1) / (count + 1)) * (maximum - minimum));
        
        return {
          ...node,
          type: "contour",
          levels,
          surface,
        };
      }
      
      case "diagram":
      case "geometry":
        return {
          ...node,
          type: node.type
        };

      case "trajectory": {
        const trajectory = sampleParametricTrajectory(
          { x: node.x, y: node.y, z: node.z },
          node.tDomain,
          node.samples ?? 100,
          scope
        );
        return {
          ...node,
          type: "trajectory",
          points: trajectory
        };
      }

      case "particle": {
        const trajectoryNode = this.document.children.find(
          n => n.id === node.trajectoryRef && (n.type === "trajectory" || n.type === "curve3d")
        );
        if (!trajectoryNode) {
          return { ...node, type: "particle", position: { x: 0, y: 0, z: 0 }, trail: [] };
        }

        const tVal = this.variables.get(node.timelineRef ?? "t") ?? 
                     (trajectoryNode.type === "trajectory" ? trajectoryNode.tDomain[0] : 
                      (trajectoryNode as any).tDomain?.[0] ?? 0);
        
        const trajectoryData = this.getNodeData(trajectoryNode.id);
        const points = trajectoryData.points || [];
        
        let position: Vector3D = { x: 0, y: 0, z: 0 };
        if (trajectoryNode.type === "trajectory") {
          const kin = computeKinematics({ x: trajectoryNode.x, y: trajectoryNode.y, z: trajectoryNode.z ?? "0" }, tVal, scope);
          position = kin.position;
        } else if ((trajectoryNode as any).tDomain) {
          const kin = computeKinematics({ x: (trajectoryNode as any).x, y: (trajectoryNode as any).y, z: (trajectoryNode as any).z ?? "0" }, tVal, scope);
          position = kin.position;
        }

        const trail: Vector3D[] = [];
        if (node.showTrail && points.length > 0) {
          const trailLength = node.trailLength ?? 50;
          
          const tDomain = trajectoryNode.type === "trajectory" ? trajectoryNode.tDomain : (trajectoryNode as any).tDomain;
          const tMin = tDomain?.[0] ?? 0;
          const tMax = tDomain?.[1] ?? 1;
          const tRange = tMax - tMin;
          const tNormalized = tRange > 0 ? Math.max(0, Math.min(1, (tVal - tMin) / tRange)) : 0;
          const currentIdx = Math.floor(tNormalized * (points.length - 1));
          
          const startIdx = Math.max(0, currentIdx - trailLength + 1);
          const endIdx = Math.min(currentIdx + 1, points.length);
          
          for (let i = startIdx; i < endIdx; i++) {
            const p = points[i];
            trail.push(typeof p === 'object' && 'x' in p ? p : { x: p[0], y: p[1], z: p[2] || 0 });
          }
        }

        return {
          ...node,
          type: "particle",
          position,
          trail,
          currentT: tVal
        };
      }

      case "vectorarrow": {
        const origin = this.resolveArray(node.origin, scope) ?? [0, 0, 0];
        const vector = this.resolveArray(node.vector, scope) ?? [0, 0, 0];
        const visualScale = node.visualScale ?? 1;
        const physicalScale = node.physicalScale ?? 1;
        const scale = visualScale * physicalScale;
        
        const end = [
          origin[0] + vector[0] * scale,
          origin[1] + vector[1] * scale,
          origin[2] + vector[2] * scale
        ];

        const tipSize = node.tipSize ?? 0.15;
        const vecMag = Math.sqrt(vector[0]**2 + vector[1]**2 + vector[2]**2);
        let tipPoints: number[][] = [];
        if (node.showTip !== false && vecMag > 0) {
          const dir = [vector[0]/vecMag, vector[1]/vecMag, vector[2]/vecMag];
          const tipBase = [end[0] - dir[0] * tipSize, end[1] - dir[1] * tipSize, end[2] - dir[2] * tipSize];
          const ortho = Math.abs(dir[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
          const side1 = [
            tipBase[0] + ortho[0] * tipSize * 0.5,
            tipBase[1] + ortho[1] * tipSize * 0.5,
            tipBase[2] + ortho[2] * tipSize * 0.5
          ];
          const side2 = [
            tipBase[0] - ortho[0] * tipSize * 0.5,
            tipBase[1] - ortho[1] * tipSize * 0.5,
            tipBase[2] - ortho[2] * tipSize * 0.5
          ];
          tipPoints = [end, side1, tipBase, side2, end];
        }

        return {
          ...node,
          type: "vectorarrow",
          origin,
          vector,
          end,
          tipPoints,
          scale,
          layer: node.layer ?? "default",
          visible: node.visible !== false
        };
      }

      case "frame": {
        const trajectoryNode = this.document.children.find(
          n => n.id === node.trajectoryRef && (n.type === "trajectory" || n.type === "curve3d")
        );
        if (!trajectoryNode) {
          return { ...node, type: "frame", T: null, N: null, B: null };
        }

        const tVal = this.variables.get(node.timelineRef ?? "t") ?? 
                     (trajectoryNode.type === "trajectory" ? trajectoryNode.tDomain[0] : 
                      (trajectoryNode as any).tDomain?.[0] ?? 0);

        let kin: any = null;
        if (trajectoryNode.type === "trajectory") {
          kin = computeKinematics({ x: trajectoryNode.x, y: trajectoryNode.y, z: trajectoryNode.z ?? "0" }, tVal, scope);
        } else {
          kin = computeKinematics({ x: (trajectoryNode as any).x, y: (trajectoryNode as any).y, z: (trajectoryNode as any).z ?? "0" }, tVal, scope);
        }

        const frameLen = node.frameLength ?? 0.8;
        const colors = node.colors ?? { T: "#06b6d4", N: "#a855f7", B: "#ec4899" };

        const isStationary = kin.isStationary || kin.speed < 1e-7;
        const crossMag = Math.sqrt(
          (kin.tangent.y * kin.binormal.z - kin.tangent.z * kin.binormal.y)**2 +
          (kin.tangent.z * kin.binormal.x - kin.tangent.x * kin.binormal.z)**2 +
          (kin.tangent.x * kin.binormal.y - kin.tangent.y * kin.binormal.x)**2
        );
        const isDegenerate = crossMag < 1e-7;

        return {
          ...node,
          type: "frame",
          position: kin.position,
          T: node.showT !== false ? {
            start: kin.position,
            end: { x: kin.position.x + kin.tangent.x * frameLen, y: kin.position.y + kin.tangent.y * frameLen, z: kin.position.z + kin.tangent.z * frameLen },
            color: colors.T,
            curvatureType: isStationary ? "undefined" : (node.curvatureType ?? "numerical"),
            curvatureValue: kin.curvature
          } : null,
          N: node.showN !== false ? {
            start: kin.position,
            end: { x: kin.position.x + kin.normal.x * frameLen, y: kin.position.y + kin.normal.y * frameLen, z: kin.position.z + kin.normal.z * frameLen },
            color: colors.N,
            curvatureType: isDegenerate ? "undefined" : (node.curvatureType ?? "numerical")
          } : null,
          B: node.showB !== false ? {
            start: kin.position,
            end: { x: kin.position.x + kin.binormal.x * frameLen, y: kin.position.y + kin.binormal.y * frameLen, z: kin.position.z + kin.binormal.z * frameLen },
            color: colors.B,
            torsionType: isDegenerate ? "undefined" : (node.torsionType ?? "numerical"),
            torsionValue: kin.torsion
          } : null,
          currentT: tVal,
          isStationary,
          isDegenerate
        };
      }

      case "field": {
        const density = node.density ?? 15;
        const [xMin, xMax] = node.xDomain;
        const [yMin, yMax] = node.yDomain;
        const is3D = node.dimensions === 3;
        const [zMin, zMax] = is3D ? (node.zDomain ?? [-5, 5]) : [0, 0];

        const vectors: any[] = [];
        const cols = density;
        const rows = density;
        const layers = is3D ? density : 1;

        const components = node.components as [string, string, string];
        const compiledX = compileExpression(components[0]);
        const compiledY = compileExpression(components[1]);
        const compiledZ = is3D && components[2] ? compileExpression(components[2]) : null;

        for (let layer = 0; layer < layers; layer++) {
          for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
              const x = xMin + (col / (cols - 1)) * (xMax - xMin);
              const y = yMin + (row / (rows - 1)) * (yMax - yMin);
              const z = is3D ? zMin + (layer / (layers - 1)) * (zMax - zMin) : 0;

              const scopeWithXYZ = { ...scope, x, y, z };

              const fx = evaluateExpression(compiledX, scopeWithXYZ);
              const fy = evaluateExpression(compiledY, scopeWithXYZ);
              const fz = compiledZ ? evaluateExpression(compiledZ, scopeWithXYZ) : 0;

              vectors.push({
                position: [x, y, z],
                vector: [fx, fy, fz],
                magnitude: Math.sqrt(fx*fx + fy*fy + fz*fz)
              });
            }
          }
        }

        return {
          ...node,
          type: "field",
          vectors,
          dimensions: node.dimensions
        };
      }

      case "region": {
        return {
          ...node,
          type: "region",
          boundary: node.boundary,
          orientation: node.orientation ?? "ccw"
        };
      }

      case "camera": {
        return {
          ...node,
          type: "camera",
          mode: node.mode ?? "fixed"
        };
      }

      case "conic": {
        return {
          ...node,
          type: "conic",
          conicScene: computeConicScene(node),
        };
      }

      case "timeline": {
        const currentValue = this.variables.get(node.name) ?? node.default ?? node.domain[0];
        return {
          ...node,
          type: "timeline",
          value: currentValue,
          speed: node.speed ?? 1.0,
          loop: node.loop ?? true,
          autoplay: node.autoplay ?? false
        };
      }

      default:
        return node;
    }
  }
  
  private resolveArray(value: any, scope: Record<string, number>): number[] | null {
    if (Array.isArray(value)) {
      const resolved: number[] = [];
      for (const item of value) {
        if (typeof item === 'number') {
          resolved.push(item);
        } else if (typeof item === 'string') {
          try {
            resolved.push(evaluateExpression(compileExpression(item), scope));
          } catch (e) {
            return null; // Failed to resolve
          }
        } else {
          return null; // Invalid type
        }
      }
      return resolved;
    }
    
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) {
          const resolved: number[] = [];
          for (const item of parsed) {
            if (typeof item === 'number') {
              resolved.push(item);
            } else if (typeof item === 'string') {
              resolved.push(evaluateExpression(compileExpression(item), scope));
            } else {
              return null;
            }
          }
          return resolved;
        }
      } catch (e) {
        const parts = value.split(',').map(part => part.trim());
        const resolved: number[] = [];
        for (const part of parts) {
          if (/^[\d.-]+$/.test(part)) {
            resolved.push(parseFloat(part));
          } else {
            try {
              resolved.push(evaluateExpression(compileExpression(part), scope));
            } catch (e) {
              return null;
            }
          }
        }
        return resolved;
      }
    }
    
    return null;
  }
  
  getVariables(): Record<string, number> {
    const result: Record<string, number> = {};
    this.variables.forEach((value, name) => {
      result[name] = value;
    });
    return result;
  }
  
  getNodeHeader(nodeId: string): MathMDNodeHeaderInfo | undefined {
    const node = this.document.children.find((item) => item.id === nodeId);
    if (!node) return undefined;
    return describeMathMDNodeHeader(node);
  }

  getNodeReport(nodeId: string): StructuredNodeReport | null {
    const node = this.document.children.find((item) => item.id === nodeId);
    if (!node) return null;
    const data = this.getNodeData(nodeId);
    return buildStructuredNodeReport(node, data);
  }

  clearCache() {
    this.nodeCache.clear();
  }
}

export {
  describeMathMDNodeHeader,
  buildStructuredNodeReport,
  buildTrajectoryReadoutData,
};
export type {
  MathMDNodeHeaderInfo,
  StructuredNodeReport,
  TrajectoryReadoutData,
};

export default MathMDCore;

export * from "./container.js";

