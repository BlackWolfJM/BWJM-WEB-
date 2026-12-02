import React, { useMemo, useRef, useState } from "react";
import { extractFreeParameters } from "@mathmd/math";
import { ChartKindIcon } from "../../../ChartKindIcon.js";
import { IconBarChart, IconCheck, IconX } from "../../../icons.js";
import { GraphConfigForm } from "./componentes/GraphConfigForm.js";
import { GraphModuleRegistry, type GraphModule } from "./GraphRegistry.js";
import { anguloPlanos3DModule } from "./tipos/AnguloPlanos3D.js";
import { anguloRectaPlano3DModule } from "./tipos/AnguloRectaPlano3D.js";
import { anguloRectas3DModule } from "./tipos/AnguloRectas3D.js";
import { areasIntegralesModule } from "./tipos/AreasIntegrales.js";
import { campoVectorial2DModule } from "./tipos/CampoVectorial2D.js";
import { campoVectorial3DModule } from "./tipos/CampoVectorial3D.js";
import { conicasModule } from "./tipos/Conicas.js";
import { coordenadas3DModule } from "./tipos/Coordenadas3D.js";
import { coordenadasPolaresModule } from "./tipos/CoordenadasPolares.js";
import { cuadricas3DModule } from "./tipos/Cuadricas3D.js";
import { curva3DModule } from "./tipos/Curva3D.js";
import { curvaParametrica2DModule } from "./tipos/CurvaParametrica2D.js";
import { curvasNivel2DModule } from "./tipos/CurvasNivel2D.js";
import { distanciaPuntoPlano3DModule } from "./tipos/DistanciaPuntoPlano3D.js";
import { distanciaPuntoRecta3DModule } from "./tipos/DistanciaPuntoRecta3D.js";
import { distanciaRectas3DModule } from "./tipos/DistanciaRectas3D.js";
import { experimentosModule } from "./tipos/Experimentos.js";
import { gradiente2D3DModule } from "./tipos/Gradiente2D3D.js";
import { grafico2DModule } from "./tipos/Grafico2D.js";
import { hessianaExtremos3DModule } from "./tipos/HessianaExtremos3D.js";
import { integralDoble3DModule } from "./tipos/IntegralDoble3D.js";
import { integralLineaGreenModule } from "./tipos/IntegralLineaGreen.js";
import { jacobiano2DModule } from "./tipos/Jacobiano2D.js";
import { lagrangeOptimizacionModule } from "./tipos/LagrangeOptimizacion.js";
import { limitesMultivariablesModule } from "./tipos/LimitesMultivariables.js";
import { lineasCorrienteModule } from "./tipos/LineasCorriente.js";
import { parametrosInteractivosModule } from "./tipos/ParametrosInteractivos.js";
import { plano3DModule } from "./tipos/Plano3D.js";
import { planoTangente3DModule } from "./tipos/PlanoTangente3D.js";
import { productoVectorialModule } from "./tipos/ProductoVectorial.js";
import { puntosCoordenadosModule } from "./tipos/PuntosCoordenados.js";
import { recta3DModule } from "./tipos/Recta3D.js";
import { sumasRiemannModule } from "./tipos/SumasRiemann.js";
import { superficie3DModule } from "./tipos/Superficie3D.js";
import { superficieParametrizada3DModule } from "./tipos/SuperficieParametrizada3D.js";
import { teoremasVectoriales3DModule } from "./tipos/TeoremasVectoriales3D.js";
import { vectores2DModule } from "./tipos/Vectores2D.js";
import { vectores3DModule } from "./tipos/Vectores3D.js";

/**
 * Registro central único con todos los tipos de gráficos de BWJM Studio.
 */
export const graphRegistry = new GraphModuleRegistry()
  .register(grafico2DModule)
  .register(superficie3DModule)
  .register(conicasModule)
  .register(curva3DModule)
  .register(curvaParametrica2DModule)
  .register(coordenadasPolaresModule)
  .register(curvasNivel2DModule)
  .register(vectores2DModule)
  .register(vectores3DModule)
  .register(puntosCoordenadosModule)
  .register(campoVectorial2DModule)
  .register(campoVectorial3DModule)
  .register(lineasCorrienteModule)
  .register(gradiente2D3DModule)
  .register(planoTangente3DModule)
  .register(productoVectorialModule)
  .register(recta3DModule)
  .register(plano3DModule)
  .register(anguloRectas3DModule)
  .register(anguloPlanos3DModule)
  .register(anguloRectaPlano3DModule)
  .register(distanciaPuntoPlano3DModule)
  .register(distanciaPuntoRecta3DModule)
  .register(distanciaRectas3DModule)
  .register(cuadricas3DModule)
  .register(coordenadas3DModule)
  .register(limitesMultivariablesModule)
  .register(hessianaExtremos3DModule)
  .register(lagrangeOptimizacionModule)
  .register(integralDoble3DModule)
  .register(jacobiano2DModule)
  .register(integralLineaGreenModule)
  .register(superficieParametrizada3DModule)
  .register(teoremasVectoriales3DModule)
  .register(areasIntegralesModule)
  .register(sumasRiemannModule)
  .register(experimentosModule)
  .register(parametrosInteractivosModule);

export const chartKinds = graphRegistry.getKindsTuple();

const GRAPH_CATEGORIES: ReadonlyArray<{
  readonly title: string;
  readonly ids: ReadonlyArray<string>;
}> = [
  {
    title: "Funciones y curvas 2D",
    ids: ["plot2d", "conics", "parametric2d", "polar2d", "contour", "point3d"],
  },
  {
    title: "Vectores y campos",
    ids: ["vector2d", "vector3d", "crossproduct", "vectorfield2d", "field", "flow2d"],
  },
  {
    title: "Geometría en ℝ³",
    ids: [
      "line3d",
      "plane3d",
      "anglebetweenlines",
      "anglebetweenplanes",
      "lineplaneangle",
      "pointplanedistance",
      "pointlinedistance",
      "linesdistance",
      "quadric3d",
      "coord3d",
    ],
  },
  {
    title: "Cálculo multivariable",
    ids: ["surface3d", "curve3d", "limit2d", "gradient", "tangentplane", "hessian3d", "lagrange"],
  },
  {
    title: "Integrales y teoremas",
    ids: [
      "doubleintegral3d",
      "jacobian2d",
      "lineintegral",
      "parametricsurface",
      "vectortheorem3d",
      "calculus",
      "riemann",
    ],
  },
  {
    title: "Laboratorio y controles",
    ids: ["experiment", "slider"],
  },
];

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export interface GraficosModalProps {
  isOpen: boolean;
  documentVariables: readonly string[];
  onClose: () => void;
  onInsert: (codeBlock: string) => void;
}

export const GraficosModal: React.FC<GraficosModalProps> = ({
  isOpen,
  documentVariables,
  onClose,
  onInsert,
}) => {
  const modules = graphRegistry.getAll();
  const [selectedId, setSelectedId] = useState<string>(modules[0].id);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const configPaneRef = useRef<HTMLDivElement>(null);
  const [configs, setConfigs] = useState<Record<string, any>>(() =>
    Object.fromEntries(modules.map((mod) => [mod.id, mod.defaultConfig()])),
  );
  const [coefficientValues, setCoefficientValues] = useState<
    Record<string, Record<string, string>>
  >({});

  const groupedModules = useMemo(() => {
    const normalized = normalizeSearch(searchQuery);
    const byId = new Map(modules.map((m) => [m.id, m]));
    const assigned = new Set<string>();
    const groups: Array<{ title: string; items: GraphModule<any>[] }> = [];

    for (const cat of GRAPH_CATEGORIES) {
      const items: GraphModule<any>[] = [];
      for (const id of cat.ids) {
        const mod = byId.get(id);
        if (!mod) continue;
        assigned.add(id);
        if (
          !normalized ||
          normalizeSearch(mod.label).includes(normalized) ||
          normalizeSearch(mod.id).includes(normalized) ||
          normalizeSearch(cat.title).includes(normalized)
        ) {
          items.push(mod);
        }
      }
      if (items.length > 0) {
        groups.push({ title: cat.title, items });
      }
    }

    const remaining = modules.filter(
      (mod) =>
        !assigned.has(mod.id) &&
        (!normalized ||
          normalizeSearch(mod.label).includes(normalized) ||
          normalizeSearch(mod.id).includes(normalized)),
    );
    if (remaining.length > 0) {
      groups.push({ title: "Otras gráficas", items: remaining });
    }
    return groups;
  }, [modules, searchQuery]);

  if (!isOpen) return null;

  const activeModule: GraphModule<any> =
    graphRegistry.get(selectedId) ?? modules[0];
  const activeCategoryTitle =
    GRAPH_CATEGORIES.find((cat) => cat.ids.includes(activeModule.id))?.title ??
    "Gráficas";
  const activeConfig = configs[activeModule.id] ?? activeModule.defaultConfig();

  const handleSelectModule = (id: string) => {
    setSelectedId(id);
    configPaneRef.current?.scrollTo({ top: 0 });
  };

  const updateActiveConfig = (nextConfig: any) => {
    setConfigs((prev) => ({ ...prev, [activeModule.id]: nextConfig }));
  };

  const expressions = activeModule.extractExpressions(activeConfig);
  let coefficientNames: string[] = [];
  try {
    if (expressions.length > 0) {
      coefficientNames = extractFreeParameters(expressions).filter(
        (name) => !documentVariables.includes(name),
      );
    }
  } catch {
    coefficientNames = [];
  }

  const coefficients = coefficientNames.map((name) => {
    const values = coefficientValues[activeModule.id];
    const text =
      values && Object.prototype.hasOwnProperty.call(values, name)
        ? values[name]
        : "1";
    return {
      name,
      text,
      value: text.trim() ? Number(text) : Number.NaN,
    };
  });

  const invalidCoefficient = coefficients.some(
    ({ value }) => !Number.isFinite(value) || Math.abs(value) > 1e6,
  );

  const moduleError = activeModule.validateError(activeConfig);
  const error =
    moduleError ??
    (invalidCoefficient
      ? "Escribe un valor entre −1 000 000 y 1 000 000 para cada coeficiente."
      : null);

  const paramControls =
    coefficients.length > 0 && !invalidCoefficient
      ? {
          enabled: true,
          parameters: coefficients.map(({ name, value }) => ({
            name,
            min: Math.min(-3, value),
            max: Math.max(3, value),
            step: 0.1,
            default: value,
          })),
        }
      : undefined;

  const generatedCode = activeModule.serialize(activeConfig, paramControls);

  const handleConfirm = () => {
    if (error) return;
    onInsert(`\n${generatedCode}\n`);
    onClose();
  };

  return (
    <div className="bwjm-modal-overlay" onClick={onClose}>
      <div
        className="bwjm-modal-container bwjm-chart-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bwjm-chart-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bwjm-modal-header">
          <div className="bwjm-modal-title">
            <IconBarChart size={18} />
            <h2 id="bwjm-chart-title">Insertar gráfica</h2>
          </div>
          <button
            className="bwjm-modal-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            <IconX size={16} />
          </button>
        </div>

        <div className="bwjm-modal-body bwjm-chart-split-body">
          <aside className="bwjm-chart-sidebar" aria-label="Catálogo de gráficas">
            <div className="bwjm-chart-sidebar-search">
              <input
                type="search"
                className="bwjm-modal-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Buscar gráfica (${modules.length})…`}
                aria-label="Filtrar tipos de gráfica"
              />
            </div>

            <div
              className="bwjm-tabs-bar"
              role="group"
              aria-label="Tipo de gráfica"
            >
              {groupedModules.length === 0 ? (
                <p className="bwjm-chart-sidebar-empty">
                  Sin coincidencias para &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                groupedModules.map((group) => (
                  <div key={group.title} className="bwjm-chart-sidebar-group">
                    <div className="bwjm-chart-sidebar-heading">
                      {group.title}
                    </div>
                    {group.items.map((mod) => (
                      <button
                        key={mod.id}
                        type="button"
                        className={
                          "bwjm-tab-item" +
                          (activeModule.id === mod.id ? " active" : "")
                        }
                        aria-pressed={activeModule.id === mod.id}
                        onClick={() => handleSelectModule(mod.id)}
                      >
                        <ChartKindIcon kind={mod.iconKind} />
                        <span>{mod.label}</span>
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>
          </aside>

          <div className="bwjm-chart-config-pane" ref={configPaneRef}>
            <div className="bwjm-chart-pane-heading">
              <ChartKindIcon kind={activeModule.iconKind} />
              <div className="bwjm-chart-pane-heading-text">
                <span className="bwjm-chart-pane-category">
                  {activeCategoryTitle}
                </span>
                <h3>{activeModule.label}</h3>
              </div>
            </div>

            <GraphConfigForm
              module={activeModule}
              config={activeConfig}
              onChange={updateActiveConfig}
              onClose={onClose}
              onDirectInsert={(block) => {
                onInsert(block);
                onClose();
              }}
            />

            {activeModule.showsDomainPiHelp && (
              <p id="bwjm-curve-domain-help" className="bwjm-chart-domain-help">
                Admite π, 2pi y π/2.
              </p>
            )}

            {coefficients.length > 0 && (
              <fieldset className="bwjm-chart-coefficients">
                <legend>Coeficientes</legend>
                <div className="bwjm-modal-grid">
                  {coefficients.map(({ name, text }) => (
                    <label key={name} className="bwjm-modal-field">
                      <span className="bwjm-modal-label">{name}</span>
                      <input
                        type="number"
                        step="any"
                        className="bwjm-modal-input"
                        value={text}
                        onChange={(event) => {
                          const value = event.target.value;
                          setCoefficientValues((previous) => ({
                            ...previous,
                            [activeModule.id]: {
                              ...previous[activeModule.id],
                              [name]: value,
                            },
                          }));
                        }}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {error && (
              <p role="alert" className="bwjm-calculus-error">
                {error}
              </p>
            )}

            {!activeModule.usesCustomFooter && (
              <details className="bwjm-chart-source">
                <summary>Ver código .bwjm</summary>
                <pre className="bwjm-code-preview">
                  <code>{generatedCode}</code>
                </pre>
              </details>
            )}
          </div>
        </div>

        {activeModule.id !== "conics" && (
          <div className="bwjm-modal-footer">
            <button className="bwjm-btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            {!activeModule.usesCustomFooter && (
              <button
                className="bwjm-btn-primary"
                disabled={Boolean(error)}
                onClick={handleConfirm}
              >
                <IconCheck size={14} />
                <span>Insertar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface GraficosActionProps {
  onOpenGraphModal: () => void;
}

export const Graficos: React.FC<GraficosActionProps> = ({ onOpenGraphModal }) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Gráficos y superficies"
    onClick={onOpenGraphModal}
  >
    <IconBarChart size={17} />
    <span>Gráficos y superficies</span>
  </button>
);
