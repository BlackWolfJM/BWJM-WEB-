import type { GraphParameterControls } from "@mathmd/ast";
import { parseDomainLimit } from "@mathmd/parser";
import { extractFreeParameters } from "@mathmd/math";
import type { ChartIconKind } from "../../../ChartKindIcon.js";

export type GraphFieldSpec =
  | {
      kind: "text" | "number" | "checkbox";
      key: string;
      label: string;
      placeholder?: string;
      fullWidth?: boolean;
      min?: number;
      max?: number;
      step?: string;
      ariaLabel?: string;
      ariaDescribedBy?: string;
    }
  | {
      kind: "range-pair";
      minKey: string;
      maxKey: string;
      label: string;
      fullWidth?: boolean;
      minAriaLabel?: string;
      maxAriaLabel?: string;
      ariaDescribedBy?: string;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      fullWidth?: boolean;
      options: ReadonlyArray<{ value: string; label: string }>;
    }
  | {
      kind: "color";
      key: string;
      label: string;
    }
  | {
      kind: "presets";
      key: string;
      legend: string;
      presets: ReadonlyArray<readonly [ChartIconKind, string, string]>;
      selectedValue?: string;
    }
  | {
      kind: "note";
      text: string;
    }
  | {
      kind: "formula";
      text: string;
      latex?: string;
    }
  | {
      kind: "integration-guide";
    }
  | {
      kind: "conic-composer";
    };

/**
 * Contrato común orientado a objetos para todos los módulos de gráficos en BWJM Studio.
 * Lógica 100% TypeScript (.ts) desacoplada de la vista React (.tsx).
 */
export interface GraphModule<TConfig = any> {
  readonly id: string;
  readonly label: string;
  readonly iconKind: ChartIconKind;
  readonly usesCustomFooter?: boolean;
  readonly showsDomainPiHelp?: boolean;

  defaultConfig(): TConfig;
  extractExpressions(config: TConfig): string[];
  validateError(config: TConfig): string | null;
  validate(config: unknown): boolean;
  serialize(config: unknown, paramControls?: GraphParameterControls): string;
  getFields(config: TConfig): readonly GraphFieldSpec[];
  updateField?(config: TConfig, key: string, value: string): TConfig;
}

/**
 * Clase base abstracta POO que agrupa validación de dominios, extracción de
 * parámetros libres y serialización determinista de bloques .bwjm.
 */
export abstract class BaseGraphModule<
  TConfig extends Record<string, any>,
> implements GraphModule<TConfig> {
  abstract readonly id: string;
  abstract readonly label: string;
  abstract readonly iconKind: ChartIconKind;
  readonly usesCustomFooter: boolean = false;
  readonly showsDomainPiHelp: boolean = false;

  abstract defaultConfig(): TConfig;

  extractExpressions(_config: TConfig): string[] {
    return [];
  }

  abstract validateError(config: TConfig): string | null;

  validate(config: unknown): boolean {
    if (!config || typeof config !== "object") return false;
    return this.validateError(config as TConfig) === null;
  }

  protected abstract serializeBody(config: TConfig): string;

  serialize(config: unknown, paramControls?: GraphParameterControls): string {
    const body = this.serializeBody(
      (config as TConfig) ?? this.defaultConfig(),
    );
    const fence = String.fromCharCode(96).repeat(3);
    if (
      paramControls?.enabled &&
      paramControls.parameters.length > 0 &&
      body.endsWith(fence)
    ) {
      return (
        body.slice(0, -fence.length) +
        "paramControls: " +
        JSON.stringify(paramControls) +
        "\n" +
        fence
      );
    }
    return body;
  }

  abstract getFields(config: TConfig): readonly GraphFieldSpec[];

  updateField(config: TConfig, key: string, value: string): TConfig {
    return { ...config, [key]: value };
  }

  protected validateDomainPair(minText: string, maxText: string): boolean {
    const minVal = parseDomainLimit(minText);
    const maxVal = parseDomainLimit(maxText);
    return minVal !== undefined && maxVal !== undefined && minVal < maxVal;
  }

  protected validateNonEmptyExpressions(
    expressions: readonly string[],
  ): boolean {
    if (expressions.some((expr) => !expr || !expr.trim())) return false;
    try {
      extractFreeParameters([...expressions]);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Registro central orientado a objetos para todos los módulos de gráficos.
 */
export class GraphModuleRegistry {
  private readonly modules = new Map<string, GraphModule<any>>();

  register<TConfig>(module: GraphModule<TConfig>): this {
    this.modules.set(module.id, module);
    return this;
  }

  get(id: string): GraphModule<any> | undefined {
    return this.modules.get(id);
  }

  getAll(): GraphModule<any>[] {
    return Array.from(this.modules.values());
  }

  getKindsTuple(): Array<readonly [string, string]> {
    return this.getAll().map((m) => [m.id, m.label] as const);
  }
}
